import type {
  MealPreferencesInput,
  RecipeCandidate,
  RhythmRoutineInput,
} from "./types";

export const DEFAULT_DAILY_BRIEFING_TIME = "08:00";
export const DAILY_BRIEFING_GRACE_MINUTES = 90;

export const DEFAULT_MEAL_PREFERENCES: MealPreferencesInput = {
  allowedProteins: [
    "chicken",
    "fish",
    "vegetarian",
    "eggs",
    "beans",
    "lentils",
    "pantry",
  ],
  excludedIngredients: ["beef", "pork", "lamb", "veal", "red meat"],
  maxPrepMinutes: 45,
  kidFriendlyRequired: true,
  dailyBriefingTime: DEFAULT_DAILY_BRIEFING_TIME,
};

export const DEFAULT_RHYTHM_ROUTINES: RhythmRoutineInput[] = [
  {
    slug: "cooking",
    name: "Dinner cooking",
    defaultDueTime: "18:00",
    weight: 3,
    sort: 10,
  },
  {
    slug: "bedtime",
    name: "Kids bedtime",
    defaultDueTime: "21:00",
    weight: 3,
    sort: 20,
  },
  {
    slug: "school_bags",
    name: "School bags and tomorrow prep",
    defaultDueTime: "20:30",
    weight: 1,
    sort: 30,
  },
  {
    slug: "dishes",
    name: "Dishes reset",
    defaultDueTime: "20:45",
    weight: 2,
    sort: 40,
  },
  {
    slug: "laundry",
    name: "Laundry check",
    defaultDueTime: "19:30",
    weight: 1,
    sort: 50,
  },
  {
    slug: "tidy",
    name: "15-minute tidy",
    defaultDueTime: "19:45",
    weight: 1,
    sort: 60,
  },
  {
    slug: "groceries",
    name: "Groceries and pantry check",
    defaultDueTime: "17:30",
    weight: 1,
    sort: 70,
  },
  {
    slug: "budget_check",
    name: "Quick budget check",
    defaultDueTime: "21:15",
    weight: 1,
    sort: 80,
  },
];

export const DEFAULT_RECIPE_CATALOG: Omit<
  RecipeCandidate,
  "id" | "lastSuggestedAt" | "active"
>[] = [
  {
    title: "Chicken taco rice bowls",
    protein: "chicken",
    prepMinutes: 35,
    effort: "easy",
    kidFriendly: true,
    tags: ["rice", "sheet-pan", "customizable"],
    ingredients: ["chicken", "rice", "corn", "black beans", "avocado"],
    instructions:
      "Season chicken, roast or saute it, then serve over rice with beans, corn, and toppings.",
  },
  {
    title: "Lemon fish with couscous and peas",
    protein: "fish",
    prepMinutes: 25,
    effort: "easy",
    kidFriendly: true,
    tags: ["quick", "one-pan"],
    ingredients: ["white fish", "lemon", "couscous", "peas", "yogurt"],
    instructions:
      "Bake or pan-sear fish with lemon, fluff couscous, and warm peas on the side.",
  },
  {
    title: "Sheet pan chicken shawarma bowls",
    protein: "chicken",
    prepMinutes: 40,
    effort: "medium",
    kidFriendly: true,
    tags: ["sheet-pan", "rice", "leftovers"],
    ingredients: ["chicken", "rice", "cucumber", "tomato", "yogurt"],
    instructions:
      "Roast spiced chicken on a sheet pan and serve with rice, chopped vegetables, and yogurt sauce.",
  },
  {
    title: "Salmon rice bowls",
    protein: "fish",
    prepMinutes: 30,
    effort: "easy",
    kidFriendly: true,
    tags: ["rice", "quick"],
    ingredients: ["salmon", "rice", "cucumber", "edamame", "soy sauce"],
    instructions:
      "Bake salmon, break into pieces, and serve over rice with crunchy vegetables.",
  },
  {
    title: "Chickpea coconut curry",
    protein: "beans",
    prepMinutes: 35,
    effort: "easy",
    kidFriendly: true,
    tags: ["vegetarian", "rice", "pantry"],
    ingredients: ["chickpeas", "coconut milk", "tomatoes", "spinach", "rice"],
    instructions:
      "Simmer chickpeas with coconut milk and tomatoes, fold in spinach, and serve with rice.",
  },
  {
    title: "Veggie egg fried rice",
    protein: "eggs",
    prepMinutes: 20,
    effort: "easy",
    kidFriendly: true,
    tags: ["pantry", "quick", "rice"],
    ingredients: ["eggs", "rice", "peas", "carrots", "soy sauce"],
    instructions:
      "Scramble eggs, stir-fry vegetables, add rice, and season lightly.",
  },
  {
    title: "Tuna pasta with peas",
    protein: "fish",
    prepMinutes: 25,
    effort: "easy",
    kidFriendly: true,
    tags: ["pantry", "pasta", "quick"],
    ingredients: ["tuna", "pasta", "peas", "olive oil", "lemon"],
    instructions:
      "Boil pasta and peas, toss with tuna, olive oil, lemon, and black pepper.",
  },
  {
    title: "Black bean quesadillas",
    protein: "beans",
    prepMinutes: 20,
    effort: "easy",
    kidFriendly: true,
    tags: ["quick", "vegetarian", "pantry"],
    ingredients: ["black beans", "tortillas", "cheese", "corn", "salsa"],
    instructions:
      "Mash beans lightly, fill tortillas with beans and cheese, and toast until crisp.",
  },
  {
    title: "Chicken noodle soup",
    protein: "chicken",
    prepMinutes: 45,
    effort: "easy",
    kidFriendly: true,
    tags: ["comfort", "one-pot"],
    ingredients: ["chicken", "noodles", "carrots", "celery", "broth"],
    instructions:
      "Simmer chicken and vegetables in broth, add noodles near the end, and season gently.",
  },
  {
    title: "Lentil tomato pasta",
    protein: "lentils",
    prepMinutes: 40,
    effort: "easy",
    kidFriendly: true,
    tags: ["vegetarian", "pasta"],
    ingredients: ["lentils", "tomatoes", "pasta", "garlic", "parmesan"],
    instructions:
      "Simmer lentils in tomato sauce and spoon over pasta with cheese on top.",
  },
  {
    title: "Fish tacos with cabbage slaw",
    protein: "fish",
    prepMinutes: 30,
    effort: "easy",
    kidFriendly: true,
    tags: ["quick", "customizable"],
    ingredients: ["white fish", "tortillas", "cabbage", "lime", "yogurt"],
    instructions:
      "Cook fish with mild seasoning and serve in tortillas with crunchy slaw.",
  },
  {
    title: "Paneer and veggie tray bake",
    protein: "vegetarian",
    prepMinutes: 35,
    effort: "easy",
    kidFriendly: true,
    tags: ["vegetarian", "sheet-pan"],
    ingredients: ["paneer", "peppers", "onion", "yogurt", "rice"],
    instructions:
      "Bake paneer and vegetables with mild spices and serve with rice or flatbread.",
  },
];
