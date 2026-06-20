"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/passwords";
import { signIn } from "@/auth";
import {
  createHouseholdForUser,
  findHouseholdByCode,
  joinHouseholdByCode,
} from "@/lib/household";
import type { FormState } from "@/lib/forms";

const schema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
  mode: z.enum(["create", "join"]),
  householdName: z.string().trim().max(80).optional(),
  inviteCode: z.string().trim().max(16).optional(),
});

export async function registerAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { name, email, password, mode, householdName, inviteCode } =
    parsed.data;
  const emailLc = email.toLowerCase();

  if (mode === "create" && !householdName) {
    return { error: "Give your household a name." };
  }
  if (mode === "join" && !inviteCode) {
    return { error: "Enter an invite code." };
  }

  const existing = await db.query.users.findFirst({
    where: eq(users.email, emailLc),
  });
  if (existing) {
    return { error: "An account with that email already exists." };
  }

  // Validate the invite code before creating the account (no orphan users).
  if (mode === "join") {
    const hh = await findHouseholdByCode(inviteCode!);
    if (!hh) return { error: "That invite code didn't match a household." };
  }

  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(users)
    .values({ name, email: emailLc, passwordHash })
    .returning();

  if (mode === "create") {
    await createHouseholdForUser({ userId: user.id, name: householdName! });
  } else {
    await joinHouseholdByCode({ userId: user.id, code: inviteCode! });
  }

  // Throws a redirect on success.
  await signIn("credentials", { email: emailLc, password, redirectTo: "/finances" });
  return {};
}
