import { eq } from "drizzle-orm";
import { requireHousehold } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { memberships, users } from "@/lib/db/schema";
import { Card } from "@/components/ui";

export default async function SettingsPage() {
  const { household, role } = await requireHousehold();
  const members = await db
    .select({
      name: users.name,
      email: users.email,
      telegramUserId: users.telegramUserId,
      role: memberships.role,
    })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .where(eq(memberships.householdId, household.id));

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-lg font-semibold">Settings</h1>

      <Card>
        <h2 className="text-sm font-medium text-zinc-300">Household</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-zinc-500">Name</dt>
          <dd>{household.name}</dd>
          <dt className="text-zinc-500">Currency</dt>
          <dd>{household.currency}</dd>
          <dt className="text-zinc-500">Time zone</dt>
          <dd>{household.timezone}</dd>
          <dt className="text-zinc-500">Your role</dt>
          <dd>{role}</dd>
        </dl>
      </Card>

      <Card>
        <h2 className="text-sm font-medium text-zinc-300">
          Invite your partner
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Share this code — they choose “Join with a code” when signing up.
        </p>
        <div className="mt-3 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-center font-mono text-lg tracking-[0.3em]">
          {household.inviteCode ?? "—"}
        </div>
      </Card>

      <Card>
        <h2 className="text-sm font-medium text-zinc-300">Telegram</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-zinc-500">Group chat</dt>
          <dd>{household.telegramChatId ?? "Not linked"}</dd>
          <dt className="text-zinc-500">Group command</dt>
          <dd className="font-mono">/link {household.inviteCode ?? "INVITE"}</dd>
          <dt className="text-zinc-500">User command</dt>
          <dd className="font-mono">/linkuser your@email.com</dd>
        </dl>
      </Card>

      <Card>
        <h2 className="text-sm font-medium text-zinc-300">Members</h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {members.map((m, i) => (
            <li key={i} className="flex items-center justify-between">
              <span>{m.name ?? m.email}</span>
              <span className="text-xs text-zinc-500">
                {m.role}
                {m.telegramUserId ? " - Telegram linked" : ""}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
