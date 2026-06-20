import { asc, eq } from "drizzle-orm";
import { requireHousehold } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { messages, users } from "@/lib/db/schema";
import { Button, Card } from "@/components/ui";
import { deleteMessageAction, sendWebMessageAction } from "./actions";

export default async function ChatPage() {
  const { household } = await requireHousehold();
  const rows = await db
    .select({
      id: messages.id,
      text: messages.text,
      source: messages.source,
      createdAt: messages.createdAt,
      senderName: users.name,
      senderEmail: users.email,
    })
    .from(messages)
    .leftJoin(users, eq(messages.senderUserId, users.id))
    .where(eq(messages.householdId, household.id))
    .orderBy(asc(messages.createdAt));

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-semibold">Chat</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Telegram group messages mirrored into the household dashboard.
        </p>
      </div>

      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-medium text-zinc-300">
              Telegram group
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              {household.telegramChatId
                ? `Linked chat ${household.telegramChatId}`
                : "Add the bot to your family group and send /link followed by your invite code."}
            </p>
          </div>
          {!household.telegramChatId ? (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-sm">
              /link {household.inviteCode ?? "INVITE"}
            </div>
          ) : null}
        </div>
      </Card>

      <Card className="p-0">
        <ul className="flex max-h-[32rem] flex-col gap-3 overflow-y-auto p-4">
          {rows.length ? (
            rows.map((message) => (
              <li key={message.id} className="rounded-lg border border-zinc-800 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500">
                      {message.senderName ??
                        message.senderEmail ??
                        (message.source === "telegram" ? "Telegram" : "Web")}
                      {" - "}
                      {message.createdAt.toLocaleString()}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{message.text}</p>
                  </div>
                  <form action={deleteMessageAction}>
                    <input type="hidden" name="messageId" value={message.id} />
                    <button
                      type="submit"
                      className="text-xs text-zinc-600 underline hover:text-red-300"
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </li>
            ))
          ) : (
            <li className="rounded-lg border border-dashed border-zinc-800 px-3 py-12 text-center text-sm text-zinc-500">
              No chat messages yet.
            </li>
          )}
        </ul>
      </Card>

      <Card>
        <form action={sendWebMessageAction} className="flex flex-col gap-3">
          <label htmlFor="chatText" className="text-sm text-zinc-300">
            Send a message
          </label>
          <textarea
            id="chatText"
            name="text"
            rows={3}
            placeholder="What should everyone know?"
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none placeholder:text-zinc-600 focus:border-zinc-500"
          />
          <Button type="submit">Send</Button>
        </form>
      </Card>
    </section>
  );
}
