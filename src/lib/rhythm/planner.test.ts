import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_MEAL_PREFERENCES } from "./defaults";
import { buildDailyPlan, selectRecipe } from "./planner";
import type { RecipeCandidate, RhythmMember, RhythmRoutineInput } from "./types";

const members: RhythmMember[] = [
  { userId: "a", displayName: "Asha" },
  { userId: "b", displayName: "Nikhil" },
];

const routines: RhythmRoutineInput[] = [
  { slug: "cooking", name: "Dinner cooking", weight: 3, sort: 10 },
  { slug: "bedtime", name: "Kids bedtime", weight: 3, sort: 20 },
];

const recipes: RecipeCandidate[] = [
  {
    id: "chicken",
    title: "Chicken bowls",
    protein: "chicken",
    prepMinutes: 30,
    effort: "easy",
    kidFriendly: true,
    tags: [],
    ingredients: ["chicken", "rice"],
  },
  {
    id: "beef",
    title: "Beef pasta",
    protein: "beef",
    prepMinutes: 20,
    effort: "easy",
    kidFriendly: true,
    tags: [],
    ingredients: ["beef", "pasta"],
  },
];

test("selectRecipe excludes red meat by preferences", () => {
  const selected = selectRecipe(recipes, DEFAULT_MEAL_PREFERENCES, "2026-06-20");

  assert.equal(selected?.id, "chicken");
});

test("buildDailyPlan includes captain and splits heavy duties when possible", () => {
  const plan = buildDailyPlan({
    localDate: "2026-06-20",
    members,
    routines,
    recipes,
    mealPreferences: DEFAULT_MEAL_PREFERENCES,
    history: [],
  });
  const cooking = plan.find((item) => item.taskSlug === "cooking");
  const bedtime = plan.find((item) => item.taskSlug === "bedtime");

  assert.ok(plan.find((item) => item.taskSlug === "captain"));
  assert.ok(cooking?.assignedTo);
  assert.ok(bedtime?.assignedTo);
  assert.notEqual(cooking?.assignedTo, bedtime?.assignedTo);
  assert.equal(cooking?.recipeId, "chicken");
});
