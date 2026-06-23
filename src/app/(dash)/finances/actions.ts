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
  recurringBills,
} from "@/lib/db/schema";
import {
  budgetMonthFromParam,
  getOrCreateBudgetPeriod,
  recurringBillDateForMonth,
} from "@/lib/finances";
import { parseCents } from "@/lib/money";

export async function updateBudgetAction(formData: FormData) {
  const { household } = await requireHousehold();
  const selectedMonth = readString(formData.get("month"));
  const mode = readMode(formData);
  const budgetMonth = budgetMonthFromParam(selectedMonth, household.timezone);
  const expectedIncome = parseCents(formData.get("expectedIncome"));

  if (expectedIncome === null) {
    redirectToMonth(budgetMonth.key, "Enter income as dollars and cents.", mode);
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
    redirectToMonth(budgetMonth.key, "Could not open that budget period.", mode);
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
        mode,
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
  redirectToMonth(budgetMonth.key, undefined, mode);
}

export async function addExpenseAction(formData: FormData) {
  const { user, household } = await requireHousehold();
  const mode = readMode(formData);
  const amount = parseCents(formData.get("amount"));
  const categoryId = readString(formData.get("categoryId"));
  const spentOn = readString(formData.get("spentOn"));
  const note = readString(formData.get("note")).slice(0, 160);
  const monthKey = /^\d{4}-\d{2}-\d{2}$/.test(spentOn)
    ? spentOn.slice(0, 7)
    : budgetMonthFromParam(undefined, household.timezone).key;

  if (amount === null || amount <= 0) {
    redirectToMonth(monthKey, "Enter an expense amount greater than zero.", mode);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(spentOn)) {
    redirectToMonth(monthKey, "Choose a valid expense date.", mode);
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
    redirectToMonth(monthKey, "Choose a household category.", mode);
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
  redirectToMonth(monthKey, undefined, mode);
}

export async function deleteExpenseAction(formData: FormData) {
  const { household } = await requireHousehold();
  const id = readString(formData.get("expenseId"));
  const month = readString(formData.get("month"));
  const mode = readMode(formData);

  if (id) {
    await db
      .delete(expenses)
      .where(and(eq(expenses.id, id), eq(expenses.householdId, household.id)));
  }

  revalidatePath("/finances");
  redirectToMonth(
    month || budgetMonthFromParam(undefined, household.timezone).key,
    undefined,
    mode,
  );
}

export async function addRecurringBillAction(formData: FormData) {
  const { household } = await requireHousehold();
  const month = readString(formData.get("month"));
  const mode = readMode(formData);
  const budgetMonth = budgetMonthFromParam(month || undefined, household.timezone);
  const name = readString(formData.get("name")).slice(0, 80);
  const amount = parseCents(formData.get("amount"));
  const dueDay = Number.parseInt(readString(formData.get("dueDay")), 10);
  const categoryId = readString(formData.get("categoryId"));
  const note = readString(formData.get("note")).slice(0, 160);

  if (!name) {
    redirectToMonth(budgetMonth.key, "Name the recurring bill.", mode);
  }
  if (amount === null || amount <= 0) {
    redirectToMonth(
      budgetMonth.key,
      "Enter a recurring bill amount greater than zero.",
      mode,
    );
  }
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    redirectToMonth(budgetMonth.key, "Choose a due day from 1 to 31.", mode);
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
    redirectToMonth(budgetMonth.key, "Choose a household category.", mode);
  }

  await db.insert(recurringBills).values({
    householdId: household.id,
    categoryId: category.id,
    name,
    amount,
    dueDay,
    note: note || null,
  });

  revalidatePath("/finances");
  redirectToMonth(budgetMonth.key, undefined, mode);
}

export async function applyRecurringBillsAction(formData: FormData) {
  const { user, household } = await requireHousehold();
  const month = readString(formData.get("month"));
  const mode = readMode(formData);
  const budgetMonth = budgetMonthFromParam(month || undefined, household.timezone);
  const bills = await db
    .select({
      id: recurringBills.id,
      categoryId: recurringBills.categoryId,
      name: recurringBills.name,
      amount: recurringBills.amount,
      dueDay: recurringBills.dueDay,
      note: recurringBills.note,
    })
    .from(recurringBills)
    .innerJoin(categories, eq(recurringBills.categoryId, categories.id))
    .where(
      and(
        eq(recurringBills.householdId, household.id),
        eq(recurringBills.active, true),
        eq(categories.householdId, household.id),
        eq(categories.archived, false),
      ),
    );

  for (const bill of bills) {
    await db
      .insert(expenses)
      .values({
        householdId: household.id,
        categoryId: bill.categoryId,
        amount: bill.amount,
        spentOn: recurringBillDateForMonth(
          budgetMonth,
          bill.dueDay,
          household.timezone,
        ),
        note: bill.note || bill.name,
        recurringBillId: bill.id,
        recurringBillLocalMonth: budgetMonth.key,
        createdBy: user.id,
      })
      .onConflictDoNothing({
        target: [
          expenses.householdId,
          expenses.recurringBillId,
          expenses.recurringBillLocalMonth,
        ],
      });
  }

  revalidatePath("/finances");
  redirectToMonth(budgetMonth.key, undefined, mode);
}

export async function deleteRecurringBillAction(formData: FormData) {
  const { household } = await requireHousehold();
  const id = readString(formData.get("recurringBillId"));
  const month = readString(formData.get("month"));
  const mode = readMode(formData);
  const budgetMonth = budgetMonthFromParam(month || undefined, household.timezone);

  if (id) {
    await db
      .delete(recurringBills)
      .where(
        and(
          eq(recurringBills.id, id),
          eq(recurringBills.householdId, household.id),
        ),
      );
  }

  revalidatePath("/finances");
  redirectToMonth(budgetMonth.key, undefined, mode);
}

export async function addCategoryAction(formData: FormData) {
  const { household } = await requireHousehold();
  const month = readString(formData.get("month"));
  const mode = readMode(formData);
  const name = readString(formData.get("name")).slice(0, 50);
  const budgetMonth = budgetMonthFromParam(month || undefined, household.timezone);

  if (!name) {
    redirectToMonth(budgetMonth.key, "Name the new category.", mode);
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
  redirectToMonth(budgetMonth.key, undefined, mode);
}

function readString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

function readMode(formData: FormData): "edit" | undefined {
  return readString(formData.get("mode")) === "edit" ? "edit" : undefined;
}

function redirectToMonth(
  month: string,
  error?: string,
  mode?: "edit",
): never {
  const params = new URLSearchParams({ month });
  if (mode) params.set("mode", mode);
  if (error) params.set("error", error);
  redirect(`/finances?${params.toString()}`);
}
