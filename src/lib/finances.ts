import { DateTime } from "luxon";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { budgetPeriods } from "@/lib/db/schema";

export interface BudgetMonth {
  year: number;
  month: number;
  key: string;
  start: string;
  end: string;
  label: string;
}

export function budgetMonthFromParam(
  value: string | undefined,
  timezone: string,
): BudgetMonth {
  const parsed =
    value && /^\d{4}-\d{2}$/.test(value)
      ? DateTime.fromFormat(value, "yyyy-LL", { zone: timezone })
      : DateTime.now().setZone(timezone);
  const month = parsed.isValid ? parsed.startOf("month") : DateTime.now().setZone(timezone).startOf("month");

  return {
    year: month.year,
    month: month.month,
    key: month.toFormat("yyyy-LL"),
    start: month.toFormat("yyyy-LL-dd"),
    end: month.endOf("month").toFormat("yyyy-LL-dd"),
    label: month.toFormat("LLLL yyyy"),
  };
}

export function recurringBillDateForMonth(
  budgetMonth: Pick<BudgetMonth, "year" | "month">,
  dueDay: number,
  timezone: string,
): string {
  const monthStart = DateTime.fromObject(
    { year: budgetMonth.year, month: budgetMonth.month, day: 1 },
    { zone: timezone },
  );
  const lastDay = monthStart.daysInMonth ?? 31;
  const day = Math.max(1, Math.min(dueDay, lastDay));

  return monthStart.set({ day }).toFormat("yyyy-LL-dd");
}

export async function getOrCreateBudgetPeriod(opts: {
  householdId: string;
  year: number;
  month: number;
  expectedIncome?: number;
}) {
  const [inserted] = await db
    .insert(budgetPeriods)
    .values({
      householdId: opts.householdId,
      year: opts.year,
      month: opts.month,
      expectedIncome: opts.expectedIncome ?? 0,
    })
    .onConflictDoNothing({
      target: [
        budgetPeriods.householdId,
        budgetPeriods.year,
        budgetPeriods.month,
      ],
    })
    .returning();

  if (inserted) return inserted;

  const [existing] = await db
    .select()
    .from(budgetPeriods)
    .where(
      and(
        eq(budgetPeriods.householdId, opts.householdId),
        eq(budgetPeriods.year, opts.year),
        eq(budgetPeriods.month, opts.month),
      ),
    )
    .limit(1);

  return existing;
}
