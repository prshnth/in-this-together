import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  date,
  uuid,
  bigint,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { AdapterAccountType } from "next-auth/adapters";

/* =========================================================================
 * Auth.js tables
 * Column names follow the @auth/drizzle-adapter contract (note the camelCase
 * DB column names — required by the adapter). We extend `user` with our own
 * snake_case columns for password auth and (later) Telegram linking.
 * ========================================================================= */

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  // --- local extensions ---
  passwordHash: text("password_hash"), // null for OAuth-only users (future)
  telegramUserId: text("telegram_user_id").unique(), // Phase 4
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => [
    primaryKey({ columns: [account.provider, account.providerAccountId] }),
  ],
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })],
);

/* =========================================================================
 * Domain tables — every row scoped to a household (the multi-tenant seam).
 * Money is stored as integer minor units (e.g. cents) in the household's
 * currency. No floats.
 * ========================================================================= */

export const households = pgTable("households", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  timezone: text("timezone").notNull().default("UTC"),
  currency: text("currency").notNull().default("USD"),
  inviteCode: text("invite_code").unique(), // share to let a partner join the household
  telegramChatId: text("telegram_chat_id"), // Phase 4: linked Telegram group
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const memberships = pgTable(
  "memberships",
  {
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"), // 'owner' | 'member'
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.householdId, t.userId] })],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sort: integer("sort").notNull().default(0),
    archived: boolean("archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("categories_household_name_uq").on(t.householdId, t.name)],
);

export const budgetPeriods = pgTable(
  "budget_periods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    month: integer("month").notNull(), // 1-12
    expectedIncome: integer("expected_income").notNull().default(0), // minor units
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("budget_periods_household_ym_uq").on(
      t.householdId,
      t.year,
      t.month,
    ),
  ],
);

export const allocations = pgTable(
  "allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    budgetPeriodId: uuid("budget_period_id")
      .notNull()
      .references(() => budgetPeriods.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull().default(0), // minor units
  },
  (t) => [
    uniqueIndex("allocations_period_category_uq").on(
      t.budgetPeriodId,
      t.categoryId,
    ),
  ],
);

export const recurringBills = pgTable(
  "recurring_bills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    amount: integer("amount").notNull(),
    dueDay: integer("due_day").notNull().default(1),
    note: text("note"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("recurring_bills_household_active_idx").on(t.householdId, t.active),
    index("recurring_bills_category_idx").on(t.categoryId),
  ],
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    amount: integer("amount").notNull(), // minor units
    spentOn: date("spent_on").notNull(), // YYYY-MM-DD; buckets the expense into a month
    note: text("note"),
    recurringBillId: uuid("recurring_bill_id").references(
      () => recurringBills.id,
      { onDelete: "set null" },
    ),
    recurringBillLocalMonth: text("recurring_bill_local_month"),
    createdBy: text("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("expenses_household_spent_on_idx").on(t.householdId, t.spentOn),
    index("expenses_category_idx").on(t.categoryId),
    uniqueIndex("expenses_household_recurring_month_uq").on(
      t.householdId,
      t.recurringBillId,
      t.recurringBillLocalMonth,
    ),
  ],
);

export const todos = pgTable(
  "todos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    done: boolean("done").notNull().default(false),
    createdBy: text("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedTo: text("assigned_to").references(() => users.id, {
      onDelete: "set null",
    }),
    dueOn: date("due_on"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("todos_household_idx").on(t.householdId)],
);

export const rhythmRoutines = pgTable(
  "rhythm_routines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    cadence: text("cadence").notNull().default("daily"),
    defaultDueTime: text("default_due_time"),
    weight: integer("weight").notNull().default(1),
    sort: integer("sort").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("rhythm_routines_household_slug_uq").on(
      t.householdId,
      t.slug,
    ),
    index("rhythm_routines_household_active_idx").on(t.householdId, t.active),
  ],
);

export const mealPreferences = pgTable(
  "meal_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    allowedProteins: jsonb("allowed_proteins")
      .$type<string[]>()
      .notNull()
      .default(
        sql`'["chicken","fish","vegetarian","eggs","beans","lentils","pantry"]'::jsonb`,
      ),
    excludedIngredients: jsonb("excluded_ingredients")
      .$type<string[]>()
      .notNull()
      .default(sql`'["beef","pork","lamb","veal","red meat"]'::jsonb`),
    maxPrepMinutes: integer("max_prep_minutes").notNull().default(45),
    kidFriendlyRequired: boolean("kid_friendly_required")
      .notNull()
      .default(true),
    dailyBriefingTime: text("daily_briefing_time").notNull().default("08:00"),
    quietHoursStart: text("quiet_hours_start").notNull().default("21:00"),
    quietHoursEnd: text("quiet_hours_end").notNull().default("07:00"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("meal_preferences_household_uq").on(t.householdId)],
);

export const recipeCatalog = pgTable(
  "recipe_catalog",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    protein: text("protein").notNull(),
    prepMinutes: integer("prep_minutes").notNull(),
    effort: text("effort").notNull().default("easy"),
    kidFriendly: boolean("kid_friendly").notNull().default(true),
    tags: jsonb("tags")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    ingredients: jsonb("ingredients")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    instructions: text("instructions"),
    source: text("source").notNull().default("curated"),
    active: boolean("active").notNull().default(true),
    lastSuggestedAt: timestamp("last_suggested_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("recipe_catalog_household_title_uq").on(
      t.householdId,
      t.title,
    ),
    index("recipe_catalog_household_active_idx").on(t.householdId, t.active),
  ],
);

export const dailyAssignments = pgTable(
  "daily_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    routineId: uuid("routine_id").references(() => rhythmRoutines.id, {
      onDelete: "set null",
    }),
    recipeId: uuid("recipe_id").references(() => recipeCatalog.id, {
      onDelete: "set null",
    }),
    localDate: date("local_date").notNull(),
    taskSlug: text("task_slug").notNull(),
    title: text("title").notNull(),
    sort: integer("sort").notNull().default(0),
    assignedTo: text("assigned_to").references(() => users.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("pending"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("daily_assignments_household_date_task_uq").on(
      t.householdId,
      t.localDate,
      t.taskSlug,
    ),
    index("daily_assignments_household_date_idx").on(
      t.householdId,
      t.localDate,
    ),
    index("daily_assignments_assigned_to_idx").on(t.assignedTo),
  ],
);

export const rhythmNotificationLogs = pgTable(
  "rhythm_notification_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    localDate: date("local_date").notNull(),
    type: text("type").notNull().default("daily_briefing"),
    channel: text("channel").notNull().default("telegram"),
    status: text("status").notNull().default("pending"),
    telegramMessageId: bigint("telegram_message_id", { mode: "number" }),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("rhythm_notification_household_date_type_uq").on(
      t.householdId,
      t.localDate,
      t.type,
    ),
    index("rhythm_notification_household_date_idx").on(
      t.householdId,
      t.localDate,
    ),
  ],
);

export const rhythmOverrides = pgTable(
  "rhythm_overrides",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    localDate: date("local_date").notNull(),
    taskSlug: text("task_slug").notNull(),
    action: text("action").notNull(),
    assignedTo: text("assigned_to").references(() => users.id, {
      onDelete: "set null",
    }),
    reason: text("reason"),
    createdBy: text("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("rhythm_overrides_household_date_task_uq").on(
      t.householdId,
      t.localDate,
      t.taskSlug,
    ),
    index("rhythm_overrides_household_date_idx").on(
      t.householdId,
      t.localDate,
    ),
  ],
);

// Phase 4 (Telegram group messages) — retained for bot history and rhythm logs.
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    senderUserId: text("sender_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    source: text("source").notNull(), // 'telegram' | 'web'
    telegramMessageId: bigint("telegram_message_id", { mode: "number" }),
    text: text("text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("messages_household_telegram_uq").on(
      t.householdId,
      t.telegramMessageId,
    ),
    index("messages_household_created_idx").on(t.householdId, t.createdAt),
  ],
);
