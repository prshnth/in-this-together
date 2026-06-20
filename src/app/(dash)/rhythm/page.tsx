import { requireHousehold } from "@/lib/auth/guards";
import {
  getMealPreferenceSettings,
  getOrCreateDailyAssignments,
  listRhythmMembers,
  listRhythmRoutines,
} from "@/lib/rhythm/repo";
import { displayAssignee } from "@/lib/rhythm/format";
import { localDateFor } from "@/lib/rhythm/schedule";
import { Button, Card, Field, Input, Label } from "@/components/ui";
import {
  completeRhythmTaskAction,
  setRoutineActiveAction,
  skipRhythmTaskAction,
  suggestRecipeAction,
  swapRhythmTaskAction,
  updateMealPreferencesAction,
} from "./actions";

const PROTEINS = [
  "chicken",
  "fish",
  "vegetarian",
  "eggs",
  "beans",
  "lentils",
  "pantry",
];

export default async function RhythmPage() {
  const { household } = await requireHousehold();
  const localDate = localDateFor(household.timezone);
  const [assignments, members, routines, prefs] = await Promise.all([
    getOrCreateDailyAssignments(household.id, localDate),
    listRhythmMembers(household.id),
    listRhythmRoutines(household.id),
    getMealPreferenceSettings(household.id),
  ]);
  const cooking = assignments.find((item) => item.taskSlug === "cooking");

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-semibold">Rhythm</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Daily family responsibilities, dinner ideas, and Telegram briefings.
        </p>
      </div>

      <Card>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-medium text-zinc-300">
              Today&apos;s plan
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              {localDate} in {household.timezone}
            </p>
          </div>
          <form action={suggestRecipeAction}>
            <input type="hidden" name="localDate" value={localDate} />
            <Button type="submit">Another dinner idea</Button>
          </form>
        </div>

        {cooking?.recipeTitle ? (
          <div className="mt-4 rounded-lg border border-emerald-900 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-100">
            Dinner idea: {cooking.recipeTitle} ({cooking.recipePrepMinutes} min,{" "}
            {cooking.recipeEffort})
          </div>
        ) : null}

        <ul className="mt-4 flex flex-col gap-3">
          {assignments.map((assignment) => (
            <li key={assignment.id} className="rounded-lg border border-zinc-800 p-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="font-medium">{assignment.title}</div>
                  <div className="mt-1 text-sm text-zinc-500">
                    {displayAssignee(assignment)}
                    {assignment.status !== "pending"
                      ? ` - ${assignment.status}`
                      : ""}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <form action={completeRhythmTaskAction}>
                    <input type="hidden" name="localDate" value={localDate} />
                    <input
                      type="hidden"
                      name="taskSlug"
                      value={assignment.taskSlug}
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-zinc-800 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-600"
                    >
                      Done
                    </button>
                  </form>
                  <form action={skipRhythmTaskAction}>
                    <input type="hidden" name="localDate" value={localDate} />
                    <input
                      type="hidden"
                      name="taskSlug"
                      value={assignment.taskSlug}
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-zinc-800 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-600"
                    >
                      Skip
                    </button>
                  </form>
                  <form action={swapRhythmTaskAction} className="flex gap-2">
                    <input type="hidden" name="localDate" value={localDate} />
                    <input
                      type="hidden"
                      name="taskSlug"
                      value={assignment.taskSlug}
                    />
                    <select
                      name="assignedTo"
                      defaultValue={assignment.assignedTo ?? ""}
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-zinc-500"
                    >
                      <option value="">Assign...</option>
                      {members.map((member) => (
                        <option key={member.userId} value={member.userId}>
                          {member.displayName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="rounded-lg border border-zinc-800 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-600"
                    >
                      Swap
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Card>
          <h2 className="text-sm font-medium text-zinc-300">
            Meal preferences
          </h2>
          <form action={updateMealPreferencesAction} className="mt-4 flex flex-col gap-4">
            <Field>
              <Label>Allowed dinner proteins</Label>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {PROTEINS.map((protein) => (
                  <label key={protein} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="allowedProteins"
                      value={protein}
                      defaultChecked={prefs.allowedProteins.includes(protein)}
                    />
                    <span className="capitalize">{protein}</span>
                  </label>
                ))}
              </div>
            </Field>
            <Field>
              <Label htmlFor="excludedIngredients">Excluded ingredients</Label>
              <Input
                id="excludedIngredients"
                name="excludedIngredients"
                defaultValue={prefs.excludedIngredients.join(", ")}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <Label htmlFor="maxPrepMinutes">Max prep minutes</Label>
                <Input
                  id="maxPrepMinutes"
                  name="maxPrepMinutes"
                  type="number"
                  min={10}
                  max={120}
                  defaultValue={prefs.maxPrepMinutes}
                />
              </Field>
              <Field>
                <Label htmlFor="dailyBriefingTime">Briefing time</Label>
                <Input
                  id="dailyBriefingTime"
                  name="dailyBriefingTime"
                  type="time"
                  defaultValue={prefs.dailyBriefingTime}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <Label htmlFor="quietHoursStart">Quiet start</Label>
                <Input
                  id="quietHoursStart"
                  name="quietHoursStart"
                  type="time"
                  defaultValue={prefs.quietHoursStart}
                />
              </Field>
              <Field>
                <Label htmlFor="quietHoursEnd">Quiet end</Label>
                <Input
                  id="quietHoursEnd"
                  name="quietHoursEnd"
                  type="time"
                  defaultValue={prefs.quietHoursEnd}
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="kidFriendlyRequired"
                defaultChecked={prefs.kidFriendlyRequired}
              />
              <span>Only suggest kid-friendly recipes</span>
            </label>
            <Button type="submit">Save preferences</Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-sm font-medium text-zinc-300">Recurring duties</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {routines.map((routine) => (
              <li
                key={routine.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 px-3 py-2"
              >
                <div>
                  <div className="text-sm font-medium">{routine.name}</div>
                  <div className="text-xs text-zinc-500">
                    Weight {routine.weight}
                    {routine.defaultDueTime
                      ? ` - around ${routine.defaultDueTime}`
                      : ""}
                  </div>
                </div>
                <form action={setRoutineActiveAction}>
                  <input type="hidden" name="routineId" value={routine.id ?? ""} />
                  <input
                    type="hidden"
                    name="active"
                    value={routine.active ? "false" : "true"}
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-zinc-800 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-600"
                  >
                    {routine.active ? "Pause" : "Enable"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}
