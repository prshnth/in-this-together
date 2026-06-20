"use client";

import { useActionState, useState } from "react";
import { createOrJoinAction } from "./actions";
import { Alert, Button, Card, Field, Input, Label } from "@/components/ui";

function tabClass(active: boolean) {
  return `flex-1 rounded-lg border px-3 py-1.5 text-sm transition ${
    active
      ? "border-zinc-400 bg-zinc-800 text-zinc-100"
      : "border-zinc-800 text-zinc-400 hover:text-zinc-200"
  }`;
}

export function OnboardingForm() {
  const [state, action, pending] = useActionState(createOrJoinAction, {});
  const [mode, setMode] = useState<"create" | "join">("create");

  return (
    <Card>
      <h1 className="text-xl font-semibold">Set up your household</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Create a new one, or join your partner&apos;s with their code.
      </p>
      <form action={action} className="mt-5 flex flex-col gap-3">
        {state.error ? <Alert>{state.error}</Alert> : null}
        <input type="hidden" name="mode" value={mode} />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("create")}
            className={tabClass(mode === "create")}
          >
            Start a household
          </button>
          <button
            type="button"
            onClick={() => setMode("join")}
            className={tabClass(mode === "join")}
          >
            Join with a code
          </button>
        </div>

        {mode === "create" ? (
          <Field>
            <Label htmlFor="householdName">Household name</Label>
            <Input
              id="householdName"
              name="householdName"
              placeholder="The Reddys"
            />
          </Field>
        ) : (
          <Field>
            <Label htmlFor="inviteCode">Invite code</Label>
            <Input
              id="inviteCode"
              name="inviteCode"
              placeholder="ABCD2345"
              autoCapitalize="characters"
            />
          </Field>
        )}

        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Continue"}
        </Button>
      </form>
    </Card>
  );
}
