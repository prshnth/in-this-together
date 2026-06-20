"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction } from "./actions";
import { Alert, Button, Card, Field, Input, Label } from "@/components/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, {});
  return (
    <Card>
      <h1 className="text-xl font-semibold">Welcome back</h1>
      <p className="mt-1 text-sm text-zinc-400">Sign in to your household.</p>
      <form action={action} className="mt-5 flex flex-col gap-3">
        {state.error ? <Alert>{state.error}</Alert> : null}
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
            autoComplete="current-password"
            required
          />
        </Field>
        <Button type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-4 text-sm text-zinc-400">
        No account?{" "}
        <Link href="/signup" className="text-zinc-200 underline">
          Create one
        </Link>
      </p>
    </Card>
  );
}
