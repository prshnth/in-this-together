import { env } from "@/lib/env";

interface TelegramSendResponse {
  ok: boolean;
  result?: { message_id?: number };
  description?: string;
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
): Promise<number | null> {
  if (!env.TELEGRAM_BOT_TOKEN) return null;

  const res = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    },
  );
  const json = (await res.json()) as TelegramSendResponse;

  if (!res.ok || !json.ok) {
    throw new Error(json.description ?? "Telegram send failed");
  }

  return json.result?.message_id ?? null;
}
