"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requireHousehold } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import {
  allocations,
  budgetPeriods,
  categories,
  expenses,
} from "@/lib/db/schema";
import { budgetMonthFromParam, getOrCreateBudgetPeriod } from "@/lib/finances";
import { parseCents } from "@/lib/money";

export async function updateBudgetAction(formData: FormData) {
  const { household } = await requireHousehold();
  const selectedMonth = readString(formData.get("month"));
  const budgetMonth = budgetMonthFromParam(selectedMonth, household.timezone);
  const expectedIncome = parseCents(formData.get("expectedIncome"));

  if (expectedIncome === null) {
    redirectToMonth(budgetMonth.key, "Enter income as dollars and cents.");
  }

  const householdCategories = await db
    .select()
    .from(categories)
    .where(
      and(eq(categories.householdId, household.id), eq(categories.archived, false)),
    );
  const period = await getOrCreateBudgetPeriod({
    householdId: household.id,
    year: budgetMonth.year,
    month: budgetMonth.month,
    expectedIncome,
  });

  if (!period) {
    redirectToMonth(budgetMonth.key, "Could not open that budget period.");
  }

  await db
    .update(budgetPeriods)
    .set({ expectedIncome })
    .where(
      and(
        eq(budgetPeriods.id, period.id),
        eq(budgetPeriods.householdId, household.id),
      ),
    );

  for (const category of householdCategories) {
    const amount = parseCents(formData.get(`allocation:${category.id}`));
    if (amount === null) {
      redirectToMonth(
        budgetMonth.key,
        `Enter a valid amount for ${category.name}.`,
      );
    }

    await db
      .insert(allocations)
      .values({
        budgetPeriodId: period.id,
        categoryId: category.id,
        amount,
      })
      .onConflictDoUpdate({
        target: [allocations.budgetPeriodId, allocations.categoryId],
        set: { amount },
      });
  }

  revalidatePath("/finances");
  redirectToMonth(budgetMonth.key);
}

export async function addExpenseAction(formData: FormData) {
  const { user, household } = await requireHousehold();
  const amount = parseCents(formData.get("amount"));
  const categoryId = readString(formData.get("categoryId"));
  const spentOn = readString(formData.get("spentOn"));
  const note = readString(formData.get("note")).slice(0, 160);
  const monthKey = /^\d{4}-\d{2}-\d{2}$/.test(spentOn)
    ? spentOn.slice(0, 7)
    : budgetMonthFromParam(undefined, household.timezone).key;

  if (amount === null || amount <= 0) {
    redirectToMonth(monthKey, "Enter an expense amount greater than zero.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(spentOn)) {
    redirectToMonth(monthKey, "Choose a valid expense date.");
  }

  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(categories.id, categoryId),
        eq(categories.householdId, household.id),
        eq(categories.archived, false),
      ),
    )
    .limit(1);
  if (!category) {
    redirectToMonth(monthKey, "Choose a household category.");
  }

  await db.insert(expenses).values({
    householdId: household.id,
    categoryId: category.id,
    amount,
    spentOn,
    note: note || null,
    createdBy: user.id,
  });

  revalidatePath("/finances");
  redirectToMonth(monthKey);
}

export async function deleteExpenseAction(formData: FormData) {
  const { household } = await requireHousehold();
  const id = readString(formData.get("expenseId"));
  const month = readString(formData.get("month"));

  if (id) {
    await db
      .delete(expenses)
      .where(and(eq(expenses.id, id), eq(expenses.householdId, household.id)));
  }

  revalidatePath("/finances");
  redirectToMonth(month || budgetMonthFromParam(undefined, household.timezone).key);
}

export async function addCategoryAction(formData: FormData) {
  const { household } = await requireHousehold();
  const month = readString(formData.get("month"));
  const name = readString(formData.get("name")).slice(0, 50);
  const budgetMonth = budgetMonthFromParam(month || undefined, household.timezone);

  if (!name) {
    redirectToMonth(budgetMonth.key, "Name the new category.");
  }

  const existingCategories = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.householdId, household.id));

  await db
    .insert(categories)
    .values({
      householdId: household.id,
      name,
      sort: existingCategories.length * 10,
    })
    .onConflictDoNothing();

  revalidatePath("/finances");
  redirectToMonth(budgetMonth.key);
}

function readString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

function redirectToMonth(month: string, error?: string): never {
  const params = new URLSearchParams({ month });
  if (error) params.set("error", error);
  redirect(`/finances?${params.toString()}`);
}
