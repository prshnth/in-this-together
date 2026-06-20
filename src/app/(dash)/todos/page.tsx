import type { ComponentProps } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { requireHousehold } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { memberships, todos, users } from "@/lib/db/schema";
import { Button, Card, Field, Input, Label } from "@/components/ui";
import {
  addTodoAction,
  deleteTodoAction,
  setTodoDoneAction,
  updateTodoAction,
} from "./actions";

export default async function TodosPage() {
  const { household } = await requireHousehold();
  const members = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .where(eq(memberships.householdId, household.id))
    .orderBy(asc(users.name), asc(users.email));

  const rows = await db
    .select({
      id: todos.id,
      text: todos.text,
      done: todos.done,
      dueOn: todos.dueOn,
      doneAt: todos.doneAt,
      createdAt: todos.createdAt,
      assignedTo: todos.assignedTo,
      assignedName: users.name,
      assignedEmail: users.email,
    })
    .from(todos)
    .leftJoin(users, eq(todos.assignedTo, users.id))
    .where(eq(todos.householdId, household.id))
    .orderBy(asc(todos.done), asc(todos.dueOn), desc(todos.createdAt));

  const open = rows.filter((todo) => !todo.done);
  const done = rows.filter((todo) => todo.done);

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-semibold">Todos</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Shared family tasks, assignments, and due dates.
        </p>
      </div>

      <Card>
        <h2 className="text-sm font-medium text-zinc-300">Add a task</h2>
        <form action={addTodoAction} className="mt-4 grid gap-3 lg:grid-cols-[1fr_12rem_10rem_auto] lg:items-end">
          <Field>
            <Label htmlFor="todoText">Task</Label>
            <Input id="todoText" name="text" placeholder="Pack school bags" />
          </Field>
          <Field>
            <Label htmlFor="assignedTo">Assign</Label>
            <MemberSelect id="assignedTo" name="assignedTo" members={members} />
          </Field>
          <Field>
            <Label htmlFor="dueOn">Due</Label>
            <Input id="dueOn" name="dueOn" type="date" />
          </Field>
          <Button type="submit">Add</Button>
        </form>
      </Card>

      <TodoList title="Open" todos={open} members={members} doneValue="true" />
      <TodoList title="Done" todos={done} members={members} doneValue="false" />
    </section>
  );
}

function TodoList({
  title,
  todos: todoRows,
  members,
  doneValue,
}: {
  title: string;
  todos: Array<{
    id: string;
    text: string;
    done: boolean;
    dueOn: string | null;
    assignedTo: string | null;
    assignedName: string | null;
    assignedEmail: string | null;
  }>;
  members: Array<{ id: string; name: string | null; email: string | null }>;
  doneValue: "true" | "false";
}) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-zinc-300">{title}</h2>
        <span className="text-xs text-zinc-500">{todoRows.length}</span>
      </div>
      <ul className="mt-4 flex flex-col gap-3">
        {todoRows.length ? (
          todoRows.map((todo) => (
            <li key={todo.id} className="rounded-lg border border-zinc-800 p-3">
              <form action={updateTodoAction} className="grid gap-3 lg:grid-cols-[1fr_12rem_10rem_auto] lg:items-end">
                <input type="hidden" name="todoId" value={todo.id} />
                <Field>
                  <Label htmlFor={`text-${todo.id}`}>Task</Label>
                  <Input
                    id={`text-${todo.id}`}
                    name="text"
                    defaultValue={todo.text}
                  />
                </Field>
                <Field>
                  <Label htmlFor={`assigned-${todo.id}`}>Assign</Label>
                  <MemberSelect
                    id={`assigned-${todo.id}`}
                    name="assignedTo"
                    members={members}
                    defaultValue={todo.assignedTo ?? ""}
                  />
                </Field>
                <Field>
                  <Label htmlFor={`due-${todo.id}`}>Due</Label>
                  <Input
                    id={`due-${todo.id}`}
                    name="dueOn"
                    type="date"
                    defaultValue={todo.dueOn ?? ""}
                  />
                </Field>
                <Button type="submit">Save</Button>
              </form>
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="text-xs text-zinc-500">
                  {todo.assignedName ?? todo.assignedEmail ?? "Unassigned"}
                  {todo.dueOn ? ` - due ${todo.dueOn}` : ""}
                </div>
                <div className="flex gap-2">
                  <form action={setTodoDoneAction}>
                    <input type="hidden" name="todoId" value={todo.id} />
                    <input type="hidden" name="done" value={doneValue} />
                    <button
                      type="submit"
                      className="rounded-lg border border-zinc-800 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-600"
                    >
                      {todo.done ? "Reopen" : "Done"}
                    </button>
                  </form>
                  <form action={deleteTodoAction}>
                    <input type="hidden" name="todoId" value={todo.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-zinc-800 px-3 py-2 text-sm text-zinc-400 hover:border-red-800 hover:text-red-300"
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))
        ) : (
          <li className="rounded-lg border border-dashed border-zinc-800 px-3 py-6 text-center text-sm text-zinc-500">
            Nothing here.
          </li>
        )}
      </ul>
    </Card>
  );
}

function MemberSelect({
  members,
  ...props
}: {
  members: Array<{ id: string; name: string | null; email: string | null }>;
} & ComponentProps<"select">) {
  return (
    <select
      {...props}
      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-zinc-500"
    >
      <option value="">Unassigned</option>
      {members.map((member) => (
        <option key={member.id} value={member.id}>
          {member.name ?? member.email ?? "Member"}
        </option>
      ))}
    </select>
  );
}
