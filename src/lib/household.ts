import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { households, memberships, categories } from "@/lib/db/schema";
import { ensureRhythmDefaults } from "@/lib/rhythm/repo";

// Seeded when a household is created; fully editable afterward.
export const DEFAULT_CATEGORIES = [
  "Mortgage",
  "Groceries",
  "Utilities",
  "Daycare",
  "Transport",
  "Dining",
  "Misc",
];

// Short, shareable, visually unambiguous (no 0/O/1/I/L).
export function generateInviteCode(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) {
    s += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return s;
}

export async function getActiveHousehold(userId: string) {
  const rows = await db
    .select({ household: households, role: memberships.role })
    .from(memberships)
    .innerJoin(households, eq(memberships.householdId, households.id))
    .where(eq(memberships.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

export async function seedDefaultCategories(householdId: string) {
  await db
    .insert(categories)
    .values(
      DEFAULT_CATEGORIES.map((name, i) => ({ householdId, name, sort: i })),
    )
    .onConflictDoNothing();
}

export async function createHouseholdForUser(opts: {
  userId: string;
  name: string;
  timezone?: string;
  currency?: string;
}) {
  const [hh] = await db
    .insert(households)
    .values({
      name: opts.name,
      timezone: opts.timezone ?? "UTC",
      currency: opts.currency ?? "USD",
      inviteCode: generateInviteCode(),
    })
    .returning();

  await db
    .insert(memberships)
    .values({ householdId: hh.id, userId: opts.userId, role: "owner" });

  await seedDefaultCategories(hh.id);
  await ensureRhythmDefaults(hh.id);
  return hh;
}

export async function findHouseholdByCode(code: string) {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  return (
    (await db.query.households.findFirst({
      where: eq(households.inviteCode, normalized),
    })) ?? null
  );
}

export async function joinHouseholdByCode(opts: {
  userId: string;
  code: string;
}) {
  const hh = await findHouseholdByCode(opts.code);
  if (!hh) return null;

  await db
    .insert(memberships)
    .values({ householdId: hh.id, userId: opts.userId, role: "member" })
    .onConflictDoNothing();

  return hh;
}
