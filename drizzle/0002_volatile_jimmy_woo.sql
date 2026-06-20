CREATE TABLE "daily_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"routine_id" uuid,
	"recipe_id" uuid,
	"local_date" date NOT NULL,
	"task_slug" text NOT NULL,
	"title" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"assigned_to" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meal_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"allowed_proteins" jsonb DEFAULT '["chicken","fish","vegetarian","eggs","beans","lentils","pantry"]'::jsonb NOT NULL,
	"excluded_ingredients" jsonb DEFAULT '["beef","pork","lamb","veal","red meat"]'::jsonb NOT NULL,
	"max_prep_minutes" integer DEFAULT 45 NOT NULL,
	"kid_friendly_required" boolean DEFAULT true NOT NULL,
	"daily_briefing_time" text DEFAULT '08:00' NOT NULL,
	"quiet_hours_start" text DEFAULT '21:00' NOT NULL,
	"quiet_hours_end" text DEFAULT '07:00' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipe_catalog" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"title" text NOT NULL,
	"protein" text NOT NULL,
	"prep_minutes" integer NOT NULL,
	"effort" text DEFAULT 'easy' NOT NULL,
	"kid_friendly" boolean DEFAULT true NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ingredients" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"instructions" text,
	"source" text DEFAULT 'curated' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_suggested_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rhythm_notification_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"type" text DEFAULT 'daily_briefing' NOT NULL,
	"channel" text DEFAULT 'telegram' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"telegram_message_id" bigint,
	"error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rhythm_overrides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"task_slug" text NOT NULL,
	"action" text NOT NULL,
	"assigned_to" text,
	"reason" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rhythm_routines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"cadence" text DEFAULT 'daily' NOT NULL,
	"default_due_time" text,
	"weight" integer DEFAULT 1 NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "daily_assignments" ADD CONSTRAINT "daily_assignments_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_assignments" ADD CONSTRAINT "daily_assignments_routine_id_rhythm_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."rhythm_routines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_assignments" ADD CONSTRAINT "daily_assignments_recipe_id_recipe_catalog_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe_catalog"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_assignments" ADD CONSTRAINT "daily_assignments_assigned_to_user_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_preferences" ADD CONSTRAINT "meal_preferences_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_catalog" ADD CONSTRAINT "recipe_catalog_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rhythm_notification_logs" ADD CONSTRAINT "rhythm_notification_logs_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rhythm_overrides" ADD CONSTRAINT "rhythm_overrides_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rhythm_overrides" ADD CONSTRAINT "rhythm_overrides_assigned_to_user_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rhythm_overrides" ADD CONSTRAINT "rhythm_overrides_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rhythm_routines" ADD CONSTRAINT "rhythm_routines_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "daily_assignments_household_date_task_uq" ON "daily_assignments" USING btree ("household_id","local_date","task_slug");--> statement-breakpoint
CREATE INDEX "daily_assignments_household_date_idx" ON "daily_assignments" USING btree ("household_id","local_date");--> statement-breakpoint
CREATE INDEX "daily_assignments_assigned_to_idx" ON "daily_assignments" USING btree ("assigned_to");--> statement-breakpoint
CREATE UNIQUE INDEX "meal_preferences_household_uq" ON "meal_preferences" USING btree ("household_id");--> statement-breakpoint
CREATE UNIQUE INDEX "recipe_catalog_household_title_uq" ON "recipe_catalog" USING btree ("household_id","title");--> statement-breakpoint
CREATE INDEX "recipe_catalog_household_active_idx" ON "recipe_catalog" USING btree ("household_id","active");--> statement-breakpoint
CREATE UNIQUE INDEX "rhythm_notification_household_date_type_uq" ON "rhythm_notification_logs" USING btree ("household_id","local_date","type");--> statement-breakpoint
CREATE INDEX "rhythm_notification_household_date_idx" ON "rhythm_notification_logs" USING btree ("household_id","local_date");--> statement-breakpoint
CREATE UNIQUE INDEX "rhythm_overrides_household_date_task_uq" ON "rhythm_overrides" USING btree ("household_id","local_date","task_slug");--> statement-breakpoint
CREATE INDEX "rhythm_overrides_household_date_idx" ON "rhythm_overrides" USING btree ("household_id","local_date");--> statement-breakpoint
CREATE UNIQUE INDEX "rhythm_routines_household_slug_uq" ON "rhythm_routines" USING btree ("household_id","slug");--> statement-breakpoint
CREATE INDEX "rhythm_routines_household_active_idx" ON "rhythm_routines" USING btree ("household_id","active");--> statement-breakpoint
CREATE UNIQUE INDEX "messages_household_telegram_uq" ON "messages" USING btree ("household_id","telegram_message_id");