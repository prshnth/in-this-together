"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { requireHousehold } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { memberships, rhythmRoutines } from "@/lib/db/schema";
import {
  completeAssignment,
  getOrCreateDailyAssignments,
  skipAssignment,
  suggestAnotherRecipe,
  swapAssignment,
  updateMealPreferences,
} from "@/lib/rhythm/repo";
import { normalizeTaskSlug } from "@/lib/rhythm/format";
import { validTimeOrDefault } from "@/lib/rhythm/schedule";

const PROTEINS = [
  "chicken",
  "fish",
  "vegetarian",
  "eggs",
  "beans",
  "lentils",
  "pantry",
];

export async function updateMealPreferencesAction(formData: FormData) {
  const { household } = await requireHousehold();
  const allowedProteins = formData
    .getAll("allowedProteins")
    .map(String)
    .filter((protein) => PROTEINS.includes(protein));
  const excludedIngredients = readString(formData.get("excludedIngredients"))
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  const maxPrepMinutes = clampNumber(
    Number(readString(formData.get("maxPrepMinutes"))),
    10,
    120,
    45,
  );

  await updateMealPreferences({
    householdId: household.id,
    allowedProteins: allowedProteins.length ? allowedProteins : PROTEINS,
    excludedIngredients: excludedIngredients.length
      ? excludedIngredients
      : ["beef", "pork", "lamb", "veal", "red meat"],
    maxPrepMinutes,
    kidFriendlyRequired: readString(formData.get("kidFriendlyRequired")) === "on",
    dailyBriefingTime: validTimeOrDefault(
      readString(formData.get("dailyBriefingTime")),
      "08:00",
    ),
    quietHoursStart: validTimeOrDefault(
      readString(formData.get("quietHoursStart")),
      "21:00",
    ),
    quietHoursEnd: validTimeOrDefault(
      readString(formData.get("quietHoursEnd")),
      "07:00",
    ),
  });

  revalidatePath("/rhythm");
}

export async function setRoutineActiveAction(formData: FormData) {
  const { household } = await requireHousehold();
  const routineId = readString(formData.get("routineId"));
  const active = readString(formData.get("active")) === "true";

  if (!routineId) return;

  await db
    .update(rhythmRoutines)
    .set({ active })
    .where(
      and(
        eq(rhythmRoutines.id, routineId),
        eq(rhythmRoutines.householdId, household.id),
      ),
    );

  revalidatePath("/rhythm");
}

export async function completeRhythmTaskAction(formData: FormData) {
  const { household } = await requireHousehold();
  const localDate = readString(formData.get("localDate"));
  const taskSlug = normalizeTaskSlug(readString(formData.get("taskSlug")));

  if (!localDate || !taskSlug) return;

  await completeAssignment({ householdId: household.id, localDate, taskSlug });
  revalidatePath("/rhythm");
}

export async function skipRhythmTaskAction(formData: FormData) {
  const { user, household } = await requireHousehold();
  const localDate = readString(formData.get("localDate"));
  const taskSlug = normalizeTaskSlug(readString(formData.get("taskSlug")));

  if (!localDate || !taskSlug) return;

  await getOrCreateDailyAssignments(household.id, localDate);
  await skipAssignment({
    householdId: household.id,
    localDate,
    taskSlug,
    createdBy: user.id,
  });
  revalidatePath("/rhythm");
}

export async function swapRhythmTaskAction(formData: FormData) {
  const { user, household } = await requireHousehold();
  const localDate = readString(formData.get("localDate"));
  const taskSlug = normalizeTaskSlug(readString(formData.get("taskSlug")));
  const assignedTo = readString(formData.get("assignedTo"));

  if (!localDate || !taskSlug || !assignedTo) return;

  const [member] = await db
    .select({ userId: memberships.userId })
    .from(memberships)
    .where(
      and(
        eq(memberships.householdId, household.id),
        eq(memberships.userId, assignedTo),
      ),
    )
    .limit(1);
  if (!member) return;

  await getOrCreateDailyAssignments(household.id, localDate);
  await swapAssignment({
    householdId: household.id,
    localDate,
    taskSlug,
    assignedTo,
    createdBy: user.id,
  });
  revalidatePath("/rhythm");
}

export async function suggestRecipeAction(formData: FormData) {
  const { household } = await requireHousehold();
  const localDate = readString(formData.get("localDate"));

  if (!localDate) return;

  await suggestAnotherRecipe(household.id, localDate);
  revalidatePath("/rhythm");
}

function readString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

function clampNumber(
  value: number,
  min: number,
  max: number,
  fallback: number,
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}
