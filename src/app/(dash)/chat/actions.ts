"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { requireHousehold } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { sendTelegramMessage } from "@/lib/telegram/send";

export async function sendWebMessageAction(formData: FormData) {
  const { user, household } = await requireHousehold();
  const text = readString(formData.get("text")).slice(0, 2000);

  if (!text) return;

  let telegramMessageId: number | null = null;
  if (household.telegramChatId) {
    telegramMessageId = await sendTelegramMessage(household.telegramChatId, text);
  }

  await db.insert(messages).values({
    householdId: household.id,
    senderUserId: user.id,
    source: "web",
    telegramMessageId,
    text,
  });

  revalidatePath("/chat");
}

export async function deleteMessageAction(formData: FormData) {
  const { household } = await requireHousehold();
  const id = readString(formData.get("messageId"));

  if (!id) return;

  await db
    .delete(messages)
    .where(and(eq(messages.id, id), eq(messages.householdId, household.id)));

  revalidatePath("/chat");
}

function readString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}
