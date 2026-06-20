import type { AssignmentView } from "./types";

export function displayAssignee(assignment: AssignmentView): string {
  if (assignment.assignedName) return assignment.assignedName;
  if (assignment.assignedEmail) return assignment.assignedEmail;
  return "Unassigned";
}

export function formatDailyBriefing(opts: {
  householdName: string;
  localDate: string;
  assignments: AssignmentView[];
}): string {
  const assignments = [...opts.assignments].sort(
    (a, b) => a.sort - b.sort || a.title.localeCompare(b.title),
  );
  const captain = assignments.find((item) => item.taskSlug === "captain");
  const cooking = assignments.find((item) => item.taskSlug === "cooking");
  const bedtime = assignments.find((item) => item.taskSlug === "bedtime");
  const others = assignments.filter(
    (item) =>
      !["captain", "cooking", "bedtime"].includes(item.taskSlug) &&
      item.status !== "skipped",
  );

  const lines = [
    `Good morning, ${opts.householdName}.`,
    `Family rhythm for ${opts.localDate}:`,
    "",
  ];

  if (captain) lines.push(`Captain: ${displayAssignee(captain)}`);

  if (cooking) {
    const recipe = cooking.recipeTitle
      ? ` Dinner idea: ${cooking.recipeTitle} (${cooking.recipePrepMinutes ?? "?"} min, ${cooking.recipeEffort ?? "easy"}).`
      : "";
    lines.push(`Cooking: ${displayAssignee(cooking)}.${recipe}`);
  }

  if (bedtime) {
    lines.push(
      `Bedtime: ${displayAssignee(bedtime)} handles lights out by 9 PM.`,
    );
  }

  if (others.length) {
    lines.push("", "Also:");
    for (const item of others.slice(0, 4)) {
      lines.push(`- ${item.title}: ${displayAssignee(item)}`);
    }
  }

  lines.push(
    "",
    "Swap, skip, or mark things done in the group. This is a plan, not a guilt machine.",
  );

  return lines.join("\n");
}

export function normalizeTaskSlug(input: string): string {
  const value = input.trim().toLowerCase();
  const aliases: Record<string, string> = {
    bed: "bedtime",
    sleep: "bedtime",
    kids: "bedtime",
    cook: "cooking",
    dinner: "cooking",
    meal: "cooking",
    bags: "school_bags",
    school: "school_bags",
    grocery: "groceries",
    groceries: "groceries",
    tidy: "tidy",
    dishes: "dishes",
    laundry: "laundry",
    budget: "budget_check",
    captain: "captain",
  };

  return (
    aliases[value] ??
    value.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")
  );
}
