"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { registerAction } from "./actions";
import { Alert, Button, Card, Field, Input, Label } from "@/components/ui";

function tabClass(active: boolean) {
  return `flex-1 rounded-lg border px-3 py-1.5 text-sm transition ${
    active
      ? "border-zinc-400 bg-zinc-800 text-zinc-100"
      : "border-zinc-800 text-zinc-400 hover:text-zinc-200"
  }`;
}

export function SignupForm() {
  const [state, action, pending] = useActionState(registerAction, {});
  const [mode, setMode] = useState<"create" | "join">("create");

  return (
    <Card>
      <h1 className="text-xl font-semibold">Create your account</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Start a household or join your partner&apos;s.
      </p>
      <form action={action} className="mt-5 flex flex-col gap-3">
        {state.error ? <Alert>{state.error}</Alert> : null}
        <Field>
          <Label htmlFor="name">Your name</Label>
          <Input id="name" name="name" autoComplete="name" required />
        </Field>
        <Field>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </Field>
        <Field>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>

        <input type="hidden" name="mode" value={mode} />
        <div className="mt-1 flex gap-2">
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
          {pending ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="mt-4 text-sm text-zinc-400">
        Already have an account?{" "}
        <Link href="/login" className="text-zinc-200 underline">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
