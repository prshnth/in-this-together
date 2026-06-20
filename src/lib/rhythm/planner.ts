import type {
  AssignmentHistoryItem,
  MealPreferencesInput,
  PlannedAssignment,
  RecipeCandidate,
  RhythmMember,
  RhythmOverrideInput,
  RhythmRoutineInput,
} from "./types";

export function selectRecipe(
  recipes: RecipeCandidate[],
  prefs: MealPreferencesInput,
  localDate: string,
  excludeRecipeId?: string | null,
): RecipeCandidate | null {
  const allowed = new Set(prefs.allowedProteins.map(normalizeFoodTerm));
  const excluded = prefs.excludedIngredients.map(normalizeFoodTerm);

  const candidates = recipes.filter((recipe) => {
    if (recipe.active === false) return false;
    if (excludeRecipeId && recipe.id === excludeRecipeId) return false;

    const protein = normalizeFoodTerm(recipe.protein);
    if (!allowed.has(protein)) return false;
    if (recipe.prepMinutes > prefs.maxPrepMinutes) return false;
    if (prefs.kidFriendlyRequired && !recipe.kidFriendly) return false;

    const searchable = [recipe.title, recipe.protein, ...recipe.ingredients]
      .map(normalizeFoodTerm)
      .join(" ");
    return !excluded.some((term) => term && searchable.includes(term));
  });

  candidates.sort((a, b) => {
    const suggestedA = a.lastSuggestedAt?.getTime() ?? 0;
    const suggestedB = b.lastSuggestedAt?.getTime() ?? 0;
    if (suggestedA !== suggestedB) return suggestedA - suggestedB;

    return (
      stableNumber(`${localDate}:${a.id}:${a.title}`) -
      stableNumber(`${localDate}:${b.id}:${b.title}`)
    );
  });

  return candidates[0] ?? null;
}

export function buildDailyPlan(opts: {
  localDate: string;
  members: RhythmMember[];
  routines: RhythmRoutineInput[];
  recipes: RecipeCandidate[];
  mealPreferences: MealPreferencesInput;
  history: AssignmentHistoryItem[];
  overrides?: RhythmOverrideInput[];
}): PlannedAssignment[] {
  const activeRoutines = opts.routines
    .filter((routine) => routine.active !== false)
    .sort((a, b) => a.sort - b.sort || a.slug.localeCompare(b.slug));
  const overrides = new Map(
    (opts.overrides ?? []).map((override) => [override.taskSlug, override]),
  );

  const assignments: PlannedAssignment[] = [];
  const todayLoad = new Map<string, number>();
  const heavyAssigned = new Set<string>();

  const captain = chooseCaptain(opts.members, opts.localDate);
  assignments.push({
    taskSlug: "captain",
    title: "Today's captain",
    sort: 0,
    assignedTo: captain?.userId ?? null,
    status: "pending",
  });
  if (captain) todayLoad.set(captain.userId, 1);

  const recipe = selectRecipe(opts.recipes, opts.mealPreferences, opts.localDate);

  for (const routine of activeRoutines) {
    const override = overrides.get(routine.slug);
    const skipped = override?.action === "skip";
    const assignedTo = skipped
      ? null
      : override?.assignedTo ??
        chooseAssignee({
          members: opts.members,
          routine,
          localDate: opts.localDate,
          history: opts.history,
          todayLoad,
          heavyAssigned,
        })?.userId ??
        null;

    if (assignedTo) {
      todayLoad.set(assignedTo, (todayLoad.get(assignedTo) ?? 0) + routine.weight);
      if (routine.weight >= 3) heavyAssigned.add(assignedTo);
    }

    assignments.push({
      taskSlug: routine.slug,
      title: routine.name,
      sort: routine.sort,
      assignedTo,
      routineId: routine.id ?? null,
      recipeId: routine.slug === "cooking" ? recipe?.id ?? null : null,
      status: skipped ? "skipped" : "pending",
    });
  }

  return assignments;
}

function chooseCaptain(
  members: RhythmMember[],
  localDate: string,
): RhythmMember | null {
  if (!members.length) return null;
  const index = daysSinceEpoch(localDate) % members.length;
  return members[index] ?? members[0] ?? null;
}

function chooseAssignee(opts: {
  members: RhythmMember[];
  routine: RhythmRoutineInput;
  localDate: string;
  history: AssignmentHistoryItem[];
  todayLoad: Map<string, number>;
  heavyAssigned: Set<string>;
}): RhythmMember | null {
  if (!opts.members.length) return null;

  const scored = opts.members.map((member) => {
    const taskCount = opts.history.filter(
      (item) =>
        item.taskSlug === opts.routine.slug && item.assignedTo === member.userId,
    ).length;
    const mostRecentSameTask = opts.history.find(
      (item) => item.taskSlug === opts.routine.slug,
    );
    const recentPenalty =
      mostRecentSameTask?.assignedTo === member.userId ? opts.routine.weight * 4 : 0;
    const loadPenalty = (opts.todayLoad.get(member.userId) ?? 0) * 3;
    const heavyPenalty =
      opts.routine.weight >= 3 && opts.heavyAssigned.has(member.userId) ? 12 : 0;
    const tieBreaker =
      stableNumber(`${opts.localDate}:${opts.routine.slug}:${member.userId}`) /
      1_000_000;

    return {
      member,
      score: taskCount * 10 + recentPenalty + loadPenalty + heavyPenalty + tieBreaker,
    };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored[0]?.member ?? null;
}

function normalizeFoodTerm(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ");
}

function stableNumber(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function daysSinceEpoch(localDate: string): number {
  const [year, month, day] = localDate.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}
