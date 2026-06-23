import Link from "next/link";
import type { ReactNode } from "react";
import { DateTime } from "luxon";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { requireHousehold } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import {
  allocations,
  budgetPeriods,
  categories,
  expenses,
  recurringBills,
} from "@/lib/db/schema";
import { budgetMonthFromParam } from "@/lib/finances";
import { centsInputValue, formatCents } from "@/lib/money";
import { Alert, Button, Card, Field, Input, Label } from "@/components/ui";
import {
  addCategoryAction,
  addExpenseAction,
  addRecurringBillAction,
  applyRecurringBillsAction,
  deleteExpenseAction,
  deleteRecurringBillAction,
  updateBudgetAction,
} from "./actions";

type SearchParams = Promise<{ month?: string; error?: string; mode?: string }>;

export default async function FinancesPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const params = searchParams ? await searchParams : {};
  const { household } = await requireHousehold();
  const budgetMonth = budgetMonthFromParam(params.month, household.timezone);
  const currency = household.currency;
  const isEditing = params.mode === "edit";

  const [period] = await db
    .select()
    .from(budgetPeriods)
    .where(
      and(
        eq(budgetPeriods.householdId, household.id),
        eq(budgetPeriods.year, budgetMonth.year),
        eq(budgetPeriods.month, budgetMonth.month),
      ),
    )
    .limit(1);

  const activeCategories = await db
    .select()
    .from(categories)
    .where(
      and(eq(categories.householdId, household.id), eq(categories.archived, false)),
    )
    .orderBy(asc(categories.sort), asc(categories.name));

  const allocationRows = period
    ? await db
        .select()
        .from(allocations)
        .where(eq(allocations.budgetPeriodId, period.id))
    : [];

  const expenseRows = await db
    .select({
      id: expenses.id,
      amount: expenses.amount,
      spentOn: expenses.spentOn,
      note: expenses.note,
      createdAt: expenses.createdAt,
      categoryId: expenses.categoryId,
      categoryName: categories.name,
      recurringBillLocalMonth: expenses.recurringBillLocalMonth,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(
      and(
        eq(expenses.householdId, household.id),
        gte(expenses.spentOn, budgetMonth.start),
        lte(expenses.spentOn, budgetMonth.end),
      ),
    )
    .orderBy(desc(expenses.spentOn), desc(expenses.createdAt));

  const recurringBillRows = await db
    .select({
      id: recurringBills.id,
      name: recurringBills.name,
      amount: recurringBills.amount,
      dueDay: recurringBills.dueDay,
      note: recurringBills.note,
      categoryId: recurringBills.categoryId,
      categoryName: categories.name,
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
    )
    .orderBy(asc(recurringBills.dueDay), asc(recurringBills.name));

  const allocationByCategory = new Map(
    allocationRows.map((row) => [row.categoryId, row.amount]),
  );
  const spentByCategory = new Map<string, number>();
  for (const expense of expenseRows) {
    spentByCategory.set(
      expense.categoryId,
      (spentByCategory.get(expense.categoryId) ?? 0) + expense.amount,
    );
  }

  const categoryBudgets = activeCategories.map((category) => {
    const allocated = allocationByCategory.get(category.id) ?? 0;
    const spent = spentByCategory.get(category.id) ?? 0;
    return {
      ...category,
      allocated,
      spent,
      remaining: allocated - spent,
    };
  });

  const expectedIncome = period?.expectedIncome ?? 0;
  const totalAllocated = categoryBudgets.reduce(
    (sum, category) => sum + category.allocated,
    0,
  );
  const totalSpent = expenseRows.reduce((sum, expense) => sum + expense.amount, 0);
  const postedRecurringBills = expenseRows.filter(
    (expense) => expense.recurringBillLocalMonth === budgetMonth.key,
  ).length;
  const unallocated = expectedIncome - totalAllocated;
  const overallLeft = expectedIncome - totalSpent;
  const currentMonth = DateTime.fromFormat(budgetMonth.key, "yyyy-LL", {
    zone: household.timezone,
  });
  const prevMonth = currentMonth.minus({ months: 1 }).toFormat("yyyy-LL");
  const nextMonth = currentMonth.plus({ months: 1 }).toFormat("yyyy-LL");
  const modeParam = isEditing ? "&mode=edit" : "";
  const currentMonthHref = `/finances?month=${budgetMonth.key}`;
  const editHref = `${currentMonthHref}&mode=edit`;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-lg font-semibold">Finances</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Monthly income, category allocations, and expenses.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <form
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:flex"
            method="get"
          >
            {isEditing ? <input type="hidden" name="mode" value="edit" /> : null}
            <Link
              href={`/finances?month=${prevMonth}${modeParam}`}
              className="rounded-lg border border-zinc-800 px-3 py-2 text-center text-sm text-zinc-300 hover:border-zinc-600"
            >
              Prev
            </Link>
            <Input
              type="month"
              name="month"
              defaultValue={budgetMonth.key}
              className="min-w-0 sm:w-36"
            />
            <Button type="submit" className="px-3">
              View
            </Button>
            <Link
              href={`/finances?month=${nextMonth}${modeParam}`}
              className="col-span-3 rounded-lg border border-zinc-800 px-3 py-2 text-center text-sm text-zinc-300 hover:border-zinc-600 sm:col-span-1"
            >
              Next
            </Link>
          </form>
          <Link
            href={isEditing ? currentMonthHref : editHref}
            className={`rounded-lg px-4 py-2 text-center text-sm font-medium transition ${
              isEditing
                ? "border border-zinc-800 text-zinc-300 hover:border-zinc-600"
                : "bg-zinc-100 text-zinc-900 hover:bg-white"
            }`}
          >
            {isEditing ? "Done" : "Edit/Add"}
          </Link>
        </div>
      </div>

      {params.error ? <Alert>{params.error}</Alert> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          label={`${budgetMonth.label} income`}
          value={formatCents(expectedIncome, currency)}
        />
        <SummaryCard
          label="Allocated"
          value={formatCents(totalAllocated, currency)}
          muted={`${formatCents(unallocated, currency)} unallocated`}
          tone={unallocated === 0 ? "good" : unallocated < 0 ? "bad" : "warn"}
        />
        <SummaryCard
          label="Spent"
          value={formatCents(totalSpent, currency)}
          muted={`${formatCents(overallLeft, currency)} left from income`}
          tone={overallLeft < 0 ? "bad" : "good"}
        />
        <SummaryCard
          label="Categories"
          value={String(activeCategories.length)}
          muted={`${expenseRows.length} expenses, ${postedRecurringBills} recurring`}
        />
      </div>

      <Card>
        {isEditing ? (
          <form action={updateBudgetAction} className="flex flex-col gap-4">
            <input type="hidden" name="month" value={budgetMonth.key} />
            <input type="hidden" name="mode" value="edit" />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <Field>
                <Label htmlFor="expectedIncome">Expected income</Label>
                <Input
                  id="expectedIncome"
                  name="expectedIncome"
                  inputMode="decimal"
                  defaultValue={centsInputValue(expectedIncome)}
                  className="w-full sm:w-40"
                />
              </Field>
              <Button type="submit">Save budget</Button>
            </div>

            <div className="overflow-hidden rounded-lg border border-zinc-800">
              <div className="hidden gap-2 border-b border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs font-medium uppercase text-zinc-500 sm:grid sm:grid-cols-[minmax(0,1fr)_8rem_7rem_7rem]">
                <span>Category</span>
                <span className="text-right">Budget</span>
                <span className="text-right">Spent</span>
                <span className="text-right">Left</span>
              </div>
              {categoryBudgets.map((category) => (
                <div
                  key={category.id}
                  className="grid gap-3 border-b border-zinc-900 px-3 py-3 text-sm last:border-b-0 sm:grid-cols-[minmax(0,1fr)_8rem_7rem_7rem] sm:items-center sm:gap-2"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{category.name}</div>
                    <BudgetBar
                      spent={category.spent}
                      allocated={category.allocated}
                    />
                  </div>
                  <LabeledAmount label="Budget">
                    <Input
                      name={`allocation:${category.id}`}
                      inputMode="decimal"
                      defaultValue={centsInputValue(category.allocated)}
                      className="w-full text-right"
                    />
                  </LabeledAmount>
                  <LabeledAmount label="Spent">
                    <span className="text-zinc-400">
                      {formatCents(category.spent, currency)}
                    </span>
                  </LabeledAmount>
                  <LabeledAmount label="Left">
                    <span
                      className={
                        category.remaining < 0 ? "text-red-300" : "text-zinc-100"
                      }
                    >
                      {formatCents(category.remaining, currency)}
                    </span>
                  </LabeledAmount>
                </div>
              ))}
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-zinc-300">
                Budget by category
              </h2>
              <span className="text-xs text-zinc-500">{budgetMonth.label}</span>
            </div>

            <div className="overflow-hidden rounded-lg border border-zinc-800">
              <div className="hidden gap-2 border-b border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs font-medium uppercase text-zinc-500 sm:grid sm:grid-cols-[minmax(0,1fr)_7rem_7rem_7rem]">
                <span>Category</span>
                <span className="text-right">Budget</span>
                <span className="text-right">Spent</span>
                <span className="text-right">Left</span>
              </div>
              {categoryBudgets.map((category) => (
                <div
                  key={category.id}
                  className="grid gap-3 border-b border-zinc-900 px-3 py-3 text-sm last:border-b-0 sm:grid-cols-[minmax(0,1fr)_7rem_7rem_7rem] sm:items-center sm:gap-2"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{category.name}</div>
                    <BudgetBar
                      spent={category.spent}
                      allocated={category.allocated}
                    />
                  </div>
                  <LabeledAmount label="Budget">
                    {formatCents(category.allocated, currency)}
                  </LabeledAmount>
                  <LabeledAmount label="Spent">
                    <span className="text-zinc-400">
                      {formatCents(category.spent, currency)}
                    </span>
                  </LabeledAmount>
                  <LabeledAmount label="Left">
                    <span
                      className={
                        category.remaining < 0 ? "text-red-300" : "text-zinc-100"
                      }
                    >
                      {formatCents(category.remaining, currency)}
                    </span>
                  </LabeledAmount>
                </div>
              ))}
              {!categoryBudgets.length ? (
                <div className="px-3 py-6 text-center text-sm text-zinc-500">
                  No categories yet.
                </div>
              ) : null}
            </div>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium text-zinc-300">
                Recurring bills
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Rent, daycare, internet, and other stable monthly expenses.
              </p>
            </div>
            {isEditing ? (
              <form action={applyRecurringBillsAction}>
                <input type="hidden" name="month" value={budgetMonth.key} />
                <input type="hidden" name="mode" value="edit" />
                <Button
                  type="submit"
                  className="px-3"
                  disabled={!recurringBillRows.length}
                >
                  Post month
                </Button>
              </form>
            ) : null}
          </div>

          {isEditing ? (
            <form
              action={addRecurringBillAction}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <input type="hidden" name="month" value={budgetMonth.key} />
              <input type="hidden" name="mode" value="edit" />
              <Field>
                <Label htmlFor="recurringName">Bill</Label>
                <Input
                  id="recurringName"
                  name="name"
                  placeholder="Rent, daycare, internet"
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="recurringCategory">Category</Label>
                <select
                  id="recurringCategory"
                  name="categoryId"
                  required
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-zinc-500"
                >
                  {activeCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field>
                <Label htmlFor="recurringAmount">Amount</Label>
                <Input
                  id="recurringAmount"
                  name="amount"
                  inputMode="decimal"
                  placeholder="1200.00"
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="recurringDueDay">Due day</Label>
                <Input
                  id="recurringDueDay"
                  name="dueDay"
                  type="number"
                  min={1}
                  max={31}
                  defaultValue={1}
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="recurringNote">Note</Label>
                <Input
                  id="recurringNote"
                  name="note"
                  placeholder="Optional memo"
                />
              </Field>
              <div className="flex items-end">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={!activeCategories.length}
                >
                  Save recurring bill
                </Button>
              </div>
            </form>
          ) : null}

          <ul className="mt-4 flex flex-col gap-2">
            {recurringBillRows.length ? (
              recurringBillRows.map((bill) => (
                <li
                  key={bill.id}
                  className="flex flex-col gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{bill.name}</div>
                    <div className="text-xs text-zinc-500">
                      {bill.categoryName} - due day {bill.dueDay}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="font-medium">
                      {formatCents(bill.amount, currency)}
                    </span>
                    {isEditing ? (
                      <form action={deleteRecurringBillAction}>
                        <input
                          type="hidden"
                          name="recurringBillId"
                          value={bill.id}
                        />
                        <input
                          type="hidden"
                          name="month"
                          value={budgetMonth.key}
                        />
                        <input type="hidden" name="mode" value="edit" />
                        <button
                          type="submit"
                          className="text-xs text-zinc-500 underline hover:text-red-300"
                        >
                          Delete
                        </button>
                      </form>
                    ) : null}
                  </div>
                </li>
              ))
            ) : (
              <li className="rounded-lg border border-dashed border-zinc-800 px-3 py-6 text-center text-sm text-zinc-500">
                No recurring bills saved yet.
              </li>
            )}
          </ul>
        </Card>

        {isEditing ? (
          <Card>
            <h2 className="text-sm font-medium text-zinc-300">Log expense</h2>
            <form action={addExpenseAction} className="mt-4 flex flex-col gap-3">
              <input type="hidden" name="mode" value="edit" />
              <Field>
                <Label htmlFor="expenseCategory">Category</Label>
                <select
                  id="expenseCategory"
                  name="categoryId"
                  required
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-zinc-500"
                >
                  {activeCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <Label htmlFor="expenseAmount">Amount</Label>
                  <Input
                    id="expenseAmount"
                    name="amount"
                    inputMode="decimal"
                    placeholder="42.50"
                    required
                  />
                </Field>
                <Field>
                  <Label htmlFor="spentOn">Date</Label>
                  <Input
                    id="spentOn"
                    name="spentOn"
                    type="date"
                    defaultValue={DateTime.now()
                      .setZone(household.timezone)
                      .toFormat("yyyy-LL-dd")}
                    required
                  />
                </Field>
              </div>
              <Field>
                <Label htmlFor="expenseNote">Note</Label>
                <Input
                  id="expenseNote"
                  name="note"
                  placeholder="Groceries, gas, daycare..."
                />
              </Field>
              <Button type="submit" disabled={!activeCategories.length}>
                Add expense
              </Button>
            </form>
          </Card>
        ) : null}

        <Card className={isEditing ? "lg:col-span-2" : ""}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-zinc-300">
              Expenses this month
            </h2>
            <span className="text-xs text-zinc-500">{budgetMonth.label}</span>
          </div>
          <ul className="mt-4 flex flex-col gap-2">
            {expenseRows.length ? (
              expenseRows.map((expense) => (
                <li
                  key={expense.id}
                  className="flex flex-col gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {expense.note || expense.categoryName}
                    </div>
                    <div className="text-xs text-zinc-500">
                      {expense.categoryName} - {expense.spentOn}
                      {expense.recurringBillLocalMonth ? " - Recurring" : ""}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="font-medium">
                      {formatCents(expense.amount, currency)}
                    </span>
                    {isEditing ? (
                      <form action={deleteExpenseAction}>
                        <input
                          type="hidden"
                          name="expenseId"
                          value={expense.id}
                        />
                        <input
                          type="hidden"
                          name="month"
                          value={budgetMonth.key}
                        />
                        <input type="hidden" name="mode" value="edit" />
                        <button
                          type="submit"
                          className="text-xs text-zinc-500 underline hover:text-red-300"
                        >
                          Delete
                        </button>
                      </form>
                    ) : null}
                  </div>
                </li>
              ))
            ) : (
              <li className="rounded-lg border border-dashed border-zinc-800 px-3 py-6 text-center text-sm text-zinc-500">
                No expenses logged for this month.
              </li>
            )}
          </ul>
        </Card>
      </div>

      {isEditing ? (
        <Card>
          <h2 className="text-sm font-medium text-zinc-300">Add category</h2>
          <form
            action={addCategoryAction}
            className="mt-3 flex flex-col gap-2 sm:flex-row"
          >
            <input type="hidden" name="month" value={budgetMonth.key} />
            <input type="hidden" name="mode" value="edit" />
            <Input name="name" placeholder="Kids clothes" />
            <Button type="submit">Add</Button>
          </form>
        </Card>
      ) : null}
    </section>
  );
}

function SummaryCard({
  label,
  value,
  muted,
  tone,
}: {
  label: string;
  value: string;
  muted?: string;
  tone?: "good" | "warn" | "bad";
}) {
  const toneClass =
    tone === "good"
      ? "text-emerald-300"
      : tone === "warn"
        ? "text-amber-300"
        : tone === "bad"
          ? "text-red-300"
          : "text-zinc-100";

  return (
    <Card className="p-4">
      <div className="text-xs uppercase text-zinc-500">{label}</div>
      <div className={`mt-2 text-xl font-semibold sm:text-2xl ${toneClass}`}>
        {value}
      </div>
      {muted ? <div className="mt-1 text-xs text-zinc-500">{muted}</div> : null}
    </Card>
  );
}

function LabeledAmount({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-2 text-right sm:block">
      <span className="text-left text-[0.65rem] uppercase text-zinc-500 sm:hidden">
        {label}
      </span>
      <div className="min-w-0 sm:text-right">{children}</div>
    </div>
  );
}

function BudgetBar({
  spent,
  allocated,
}: {
  spent: number;
  allocated: number;
}) {
  const percent =
    allocated > 0 ? Math.min(100, Math.round((spent / allocated) * 100)) : 0;

  return (
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-900">
      <div
        className={`h-full rounded-full ${
          spent > allocated && allocated > 0 ? "bg-red-400" : "bg-emerald-400"
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
