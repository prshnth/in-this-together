"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { requireHousehold } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { memberships, todos } from "@/lib/db/schema";

export async function addTodoAction(formData: FormData) {
  const { user, household } = await requireHousehold();
  const text = readString(formData.get("text")).slice(0, 240);
  const assignedTo = await memberOrNull(
    household.id,
    readString(formData.get("assignedTo")),
  );
  const dueOn = validDateOrNull(readString(formData.get("dueOn")));

  if (!text) return;

  await db.insert(todos).values({
    householdId: household.id,
    text,
    createdBy: user.id,
    assignedTo,
    dueOn,
  });

  revalidatePath("/todos");
}

export async function updateTodoAction(formData: FormData) {
  const { household } = await requireHousehold();
  const id = readString(formData.get("todoId"));
  const text = readString(formData.get("text")).slice(0, 240);
  const assignedTo = await memberOrNull(
    household.id,
    readString(formData.get("assignedTo")),
  );
  const dueOn = validDateOrNull(readString(formData.get("dueOn")));

  if (!id || !text) return;

  await db
    .update(todos)
    .set({ text, assignedTo, dueOn })
    .where(and(eq(todos.id, id), eq(todos.householdId, household.id)));

  revalidatePath("/todos");
}

export async function setTodoDoneAction(formData: FormData) {
  const { household } = await requireHousehold();
  const id = readString(formData.get("todoId"));
  const done = readString(formData.get("done")) === "true";

  if (!id) return;

  await db
    .update(todos)
    .set({ done, doneAt: done ? new Date() : null })
    .where(and(eq(todos.id, id), eq(todos.householdId, household.id)));

  revalidatePath("/todos");
}

export async function deleteTodoAction(formData: FormData) {
  const { household } = await requireHousehold();
  const id = readString(formData.get("todoId"));

  if (!id) return;

  await db
    .delete(todos)
    .where(and(eq(todos.id, id), eq(todos.householdId, household.id)));

  revalidatePath("/todos");
}

async function memberOrNull(householdId: string, userId: string) {
  if (!userId) return null;

  const [row] = await db
    .select({ userId: memberships.userId })
    .from(memberships)
    .where(
      and(eq(memberships.householdId, householdId), eq(memberships.userId, userId)),
    )
    .limit(1);

  return row?.userId ?? null;
}

function validDateOrNull(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function readString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}
