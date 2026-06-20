import { and, asc, desc, eq, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  dailyAssignments,
  households,
  mealPreferences,
  memberships,
  recipeCatalog,
  rhythmNotificationLogs,
  rhythmOverrides,
  rhythmRoutines,
  users,
} from "@/lib/db/schema";
import {
  DEFAULT_MEAL_PREFERENCES,
  DEFAULT_RECIPE_CATALOG,
  DEFAULT_RHYTHM_ROUTINES,
} from "./defaults";
import { buildDailyPlan, selectRecipe } from "./planner";
import type {
  AssignmentHistoryItem,
  AssignmentView,
  MealPreferencesInput,
  PlannedAssignment,
  RecipeCandidate,
  RhythmMember,
  RhythmOverrideInput,
  RhythmRoutineInput,
} from "./types";

export async function ensureRhythmDefaults(householdId: string) {
  await db
    .insert(mealPreferences)
    .values({ householdId, ...DEFAULT_MEAL_PREFERENCES })
    .onConflictDoNothing();

  await db
    .insert(rhythmRoutines)
    .values(
      DEFAULT_RHYTHM_ROUTINES.map((routine) => ({
        householdId,
        slug: routine.slug,
        name: routine.name,
        cadence: "daily",
        defaultDueTime: routine.defaultDueTime ?? null,
        weight: routine.weight,
        sort: routine.sort,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(recipeCatalog)
    .values(
      DEFAULT_RECIPE_CATALOG.map((recipe) => ({
        householdId,
        ...recipe,
      })),
    )
    .onConflictDoNothing();
}

export async function getMealPreferences(
  householdId: string,
): Promise<MealPreferencesInput> {
  await ensureRhythmDefaults(householdId);
  const [prefs] = await db
    .select()
    .from(mealPreferences)
    .where(eq(mealPreferences.householdId, householdId))
    .limit(1);

  return {
    allowedProteins: prefs?.allowedProteins ?? DEFAULT_MEAL_PREFERENCES.allowedProteins,
    excludedIngredients:
      prefs?.excludedIngredients ?? DEFAULT_MEAL_PREFERENCES.excludedIngredients,
    maxPrepMinutes: prefs?.maxPrepMinutes ?? DEFAULT_MEAL_PREFERENCES.maxPrepMinutes,
    kidFriendlyRequired:
      prefs?.kidFriendlyRequired ?? DEFAULT_MEAL_PREFERENCES.kidFriendlyRequired,
    dailyBriefingTime:
      prefs?.dailyBriefingTime ?? DEFAULT_MEAL_PREFERENCES.dailyBriefingTime,
  };
}

export async function getMealPreferenceSettings(householdId: string) {
  await ensureRhythmDefaults(householdId);
  const [prefs] = await db
    .select()
    .from(mealPreferences)
    .where(eq(mealPreferences.householdId, householdId))
    .limit(1);

  return {
    allowedProteins: prefs?.allowedProteins ?? DEFAULT_MEAL_PREFERENCES.allowedProteins,
    excludedIngredients:
      prefs?.excludedIngredients ?? DEFAULT_MEAL_PREFERENCES.excludedIngredients,
    maxPrepMinutes: prefs?.maxPrepMinutes ?? DEFAULT_MEAL_PREFERENCES.maxPrepMinutes,
    kidFriendlyRequired:
      prefs?.kidFriendlyRequired ?? DEFAULT_MEAL_PREFERENCES.kidFriendlyRequired,
    dailyBriefingTime:
      prefs?.dailyBriefingTime ?? DEFAULT_MEAL_PREFERENCES.dailyBriefingTime,
    quietHoursStart: prefs?.quietHoursStart ?? "21:00",
    quietHoursEnd: prefs?.quietHoursEnd ?? "07:00",
  };
}

export async function updateMealPreferences(opts: {
  householdId: string;
  allowedProteins: string[];
  excludedIngredients: string[];
  maxPrepMinutes: number;
  kidFriendlyRequired: boolean;
  dailyBriefingTime: string;
  quietHoursStart: string;
  quietHoursEnd: string;
}) {
  await ensureRhythmDefaults(opts.householdId);
  await db
    .update(mealPreferences)
    .set({
      allowedProteins: opts.allowedProteins,
      excludedIngredients: opts.excludedIngredients,
      maxPrepMinutes: opts.maxPrepMinutes,
      kidFriendlyRequired: opts.kidFriendlyRequired,
      dailyBriefingTime: opts.dailyBriefingTime,
      quietHoursStart: opts.quietHoursStart,
      quietHoursEnd: opts.quietHoursEnd,
      updatedAt: new Date(),
    })
    .where(eq(mealPreferences.householdId, opts.householdId));
}

export async function listRhythmMembers(
  householdId: string,
): Promise<RhythmMember[]> {
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      telegramUserId: users.telegramUserId,
    })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .where(eq(memberships.householdId, householdId))
    .orderBy(asc(users.name), asc(users.email));

  return rows.map((row) => ({
    userId: row.userId,
    displayName: row.name ?? row.email ?? "Member",
    email: row.email,
    telegramUserId: row.telegramUserId,
  }));
}

export async function listRhythmRoutines(
  householdId: string,
): Promise<RhythmRoutineInput[]> {
  await ensureRhythmDefaults(householdId);
  const rows = await db
    .select()
    .from(rhythmRoutines)
    .where(eq(rhythmRoutines.householdId, householdId))
    .orderBy(asc(rhythmRoutines.sort), asc(rhythmRoutines.name));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    defaultDueTime: row.defaultDueTime,
    weight: row.weight,
    sort: row.sort,
    active: row.active,
  }));
}

export async function listRecipes(householdId: string): Promise<RecipeCandidate[]> {
  await ensureRhythmDefaults(householdId);
  const rows = await db
    .select()
    .from(recipeCatalog)
    .where(eq(recipeCatalog.householdId, householdId))
    .orderBy(asc(recipeCatalog.title));

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    protein: row.protein,
    prepMinutes: row.prepMinutes,
    effort: row.effort,
    kidFriendly: row.kidFriendly,
    tags: row.tags,
    ingredients: row.ingredients,
    instructions: row.instructions,
    active: row.active,
    lastSuggestedAt: row.lastSuggestedAt,
  }));
}

export async function listDailyAssignments(
  householdId: string,
  localDate: string,
): Promise<AssignmentView[]> {
  const rows = await db
    .select({
      id: dailyAssignments.id,
      householdId: dailyAssignments.householdId,
      localDate: dailyAssignments.localDate,
      taskSlug: dailyAssignments.taskSlug,
      title: dailyAssignments.title,
      sort: dailyAssignments.sort,
      assignedTo: dailyAssignments.assignedTo,
      assignedName: users.name,
      assignedEmail: users.email,
      status: dailyAssignments.status,
      recipeId: dailyAssignments.recipeId,
      recipeTitle: recipeCatalog.title,
      recipeProtein: recipeCatalog.protein,
      recipePrepMinutes: recipeCatalog.prepMinutes,
      recipeEffort: recipeCatalog.effort,
    })
    .from(dailyAssignments)
    .leftJoin(users, eq(dailyAssignments.assignedTo, users.id))
    .leftJoin(recipeCatalog, eq(dailyAssignments.recipeId, recipeCatalog.id))
    .where(
      and(
        eq(dailyAssignments.householdId, householdId),
        eq(dailyAssignments.localDate, localDate),
      ),
    )
    .orderBy(asc(dailyAssignments.sort), asc(dailyAssignments.title));

  return rows;
}

export async function getOrCreateDailyAssignments(
  householdId: string,
  localDate: string,
): Promise<AssignmentView[]> {
  await ensureRhythmDefaults(householdId);
  const existing = await listDailyAssignments(householdId, localDate);
  if (existing.length) return existing;

  const plan = await buildPlanForHousehold(householdId, localDate);
  if (plan.length) {
    await db
      .insert(dailyAssignments)
      .values(
        plan.map((assignment) => ({
          householdId,
          localDate,
          taskSlug: assignment.taskSlug,
          title: assignment.title,
          sort: assignment.sort,
          assignedTo: assignment.assignedTo,
          routineId: assignment.routineId ?? null,
          recipeId: assignment.recipeId ?? null,
          status: assignment.status,
          completedAt:
            assignment.status === "done" ? new Date() : null,
        })),
      )
      .onConflictDoNothing();
  }

  const cooking = plan.find((assignment) => assignment.recipeId);
  if (cooking?.recipeId) await markRecipeSuggested(cooking.recipeId);

  return listDailyAssignments(householdId, localDate);
}

export async function buildPlanForHousehold(
  householdId: string,
  localDate: string,
): Promise<PlannedAssignment[]> {
  const [members, routines, prefs, recipes, history, overrides] =
    await Promise.all([
      listRhythmMembers(householdId),
      listRhythmRoutines(householdId),
      getMealPreferences(householdId),
      listRecipes(householdId),
      listAssignmentHistory(householdId, localDate),
      listOverrides(householdId, localDate),
    ]);

  return buildDailyPlan({
    localDate,
    members,
    routines,
    recipes,
    mealPreferences: prefs,
    history,
    overrides,
  });
}

export async function completeAssignment(opts: {
  householdId: string;
  localDate: string;
  taskSlug: string;
}) {
  await db
    .update(dailyAssignments)
    .set({ status: "done", completedAt: new Date() })
    .where(
      and(
        eq(dailyAssignments.householdId, opts.householdId),
        eq(dailyAssignments.localDate, opts.localDate),
        eq(dailyAssignments.taskSlug, opts.taskSlug),
      ),
    );
}

export async function skipAssignment(opts: {
  householdId: string;
  localDate: string;
  taskSlug: string;
  createdBy?: string | null;
}) {
  await db
    .insert(rhythmOverrides)
    .values({
      householdId: opts.householdId,
      localDate: opts.localDate,
      taskSlug: opts.taskSlug,
      action: "skip",
      createdBy: opts.createdBy ?? null,
    })
    .onConflictDoUpdate({
      target: [
        rhythmOverrides.householdId,
        rhythmOverrides.localDate,
        rhythmOverrides.taskSlug,
      ],
      set: {
        action: "skip",
        assignedTo: null,
        createdBy: opts.createdBy ?? null,
        createdAt: new Date(),
      },
    });

  await db
    .update(dailyAssignments)
    .set({ status: "skipped", assignedTo: null, completedAt: new Date() })
    .where(
      and(
        eq(dailyAssignments.householdId, opts.householdId),
        eq(dailyAssignments.localDate, opts.localDate),
        eq(dailyAssignments.taskSlug, opts.taskSlug),
      ),
    );
}

export async function swapAssignment(opts: {
  householdId: string;
  localDate: string;
  taskSlug: string;
  assignedTo: string;
  createdBy?: string | null;
}) {
  await db
    .insert(rhythmOverrides)
    .values({
      householdId: opts.householdId,
      localDate: opts.localDate,
      taskSlug: opts.taskSlug,
      action: "assign",
      assignedTo: opts.assignedTo,
      createdBy: opts.createdBy ?? null,
    })
    .onConflictDoUpdate({
      target: [
        rhythmOverrides.householdId,
        rhythmOverrides.localDate,
        rhythmOverrides.taskSlug,
      ],
      set: {
        action: "assign",
        assignedTo: opts.assignedTo,
        createdBy: opts.createdBy ?? null,
        createdAt: new Date(),
      },
    });

  await db
    .update(dailyAssignments)
    .set({ assignedTo: opts.assignedTo, status: "pending", completedAt: null })
    .where(
      and(
        eq(dailyAssignments.householdId, opts.householdId),
        eq(dailyAssignments.localDate, opts.localDate),
        eq(dailyAssignments.taskSlug, opts.taskSlug),
      ),
    );
}

export async function suggestAnotherRecipe(
  householdId: string,
  localDate: string,
) {
  const assignments = await getOrCreateDailyAssignments(householdId, localDate);
  const cooking = assignments.find((item) => item.taskSlug === "cooking");
  const [prefs, recipes] = await Promise.all([
    getMealPreferences(householdId),
    listRecipes(householdId),
  ]);
  const recipe = selectRecipe(
    recipes,
    prefs,
    localDate,
    cooking?.recipeId ?? null,
  );

  if (!recipe) return null;

  await db
    .update(dailyAssignments)
    .set({ recipeId: recipe.id })
    .where(
      and(
        eq(dailyAssignments.householdId, householdId),
        eq(dailyAssignments.localDate, localDate),
        eq(dailyAssignments.taskSlug, "cooking"),
      ),
    );
  await markRecipeSuggested(recipe.id);

  return recipe;
}

export async function claimDailyBriefing(
  householdId: string,
  localDate: string,
) {
  const [log] = await db
    .insert(rhythmNotificationLogs)
    .values({
      householdId,
      localDate,
      type: "daily_briefing",
      channel: "telegram",
      status: "pending",
    })
    .onConflictDoNothing()
    .returning();

  return log ?? null;
}

export async function markDailyBriefingSent(
  logId: string,
  telegramMessageId: number | null,
) {
  await db
    .update(rhythmNotificationLogs)
    .set({
      status: "sent",
      telegramMessageId,
      sentAt: new Date(),
      error: null,
    })
    .where(eq(rhythmNotificationLogs.id, logId));
}

export async function markDailyBriefingFailed(logId: string, error: string) {
  await db
    .update(rhythmNotificationLogs)
    .set({ status: "failed", error })
    .where(eq(rhythmNotificationLogs.id, logId));
}

export async function listHouseholdsWithTelegram() {
  return db
    .select()
    .from(households)
    .where(sql`${households.telegramChatId} is not null`);
}

async function listAssignmentHistory(
  householdId: string,
  localDate: string,
): Promise<AssignmentHistoryItem[]> {
  const rows = await db
    .select({
      taskSlug: dailyAssignments.taskSlug,
      assignedTo: dailyAssignments.assignedTo,
      localDate: dailyAssignments.localDate,
    })
    .from(dailyAssignments)
    .where(
      and(
        eq(dailyAssignments.householdId, householdId),
        lt(dailyAssignments.localDate, localDate),
      ),
    )
    .orderBy(desc(dailyAssignments.localDate))
    .limit(80);

  return rows;
}

async function listOverrides(
  householdId: string,
  localDate: string,
): Promise<RhythmOverrideInput[]> {
  const rows = await db
    .select()
    .from(rhythmOverrides)
    .where(
      and(
        eq(rhythmOverrides.householdId, householdId),
        eq(rhythmOverrides.localDate, localDate),
      ),
    );

  return rows.map((row) => ({
    taskSlug: row.taskSlug,
    action: row.action,
    assignedTo: row.assignedTo,
  }));
}

async function markRecipeSuggested(recipeId: string) {
  await db
    .update(recipeCatalog)
    .set({ lastSuggestedAt: new Date() })
    .where(eq(recipeCatalog.id, recipeId));
}
