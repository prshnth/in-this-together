export interface RhythmMember {
  userId: string;
  displayName: string;
  email?: string | null;
  telegramUserId?: string | null;
}

export interface RhythmRoutineInput {
  id?: string | null;
  slug: string;
  name: string;
  defaultDueTime?: string | null;
  weight: number;
  sort: number;
  active?: boolean;
}

export interface MealPreferencesInput {
  allowedProteins: string[];
  excludedIngredients: string[];
  maxPrepMinutes: number;
  kidFriendlyRequired: boolean;
  dailyBriefingTime: string;
}

export interface RecipeCandidate {
  id: string;
  title: string;
  protein: string;
  prepMinutes: number;
  effort: string;
  kidFriendly: boolean;
  tags: string[];
  ingredients: string[];
  instructions?: string | null;
  active?: boolean;
  lastSuggestedAt?: Date | null;
}

export interface AssignmentHistoryItem {
  taskSlug: string;
  assignedTo: string | null;
  localDate: string;
}

export interface RhythmOverrideInput {
  taskSlug: string;
  action: string;
  assignedTo?: string | null;
}

export interface PlannedAssignment {
  taskSlug: string;
  title: string;
  sort: number;
  assignedTo: string | null;
  routineId?: string | null;
  recipeId?: string | null;
  status: "pending" | "done" | "skipped";
}

export interface AssignmentView {
  id: string;
  householdId: string;
  localDate: string;
  taskSlug: string;
  title: string;
  sort: number;
  assignedTo: string | null;
  assignedName: string | null;
  assignedEmail: string | null;
  status: string;
  recipeId: string | null;
  recipeTitle: string | null;
  recipeProtein: string | null;
  recipePrepMinutes: number | null;
  recipeEffort: string | null;
}
