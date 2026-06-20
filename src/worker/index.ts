import "dotenv/config";
import cron from "node-cron";
import { env } from "@/lib/env";
import { createBot } from "@/lib/telegram/bot";
import { runRhythmTick } from "@/lib/rhythm/tick";

async function main() {
  cron.schedule("* * * * *", () => {
    runRhythmTick().catch((err) => {
      console.error("[worker] rhythm tick error:", err);
    });
  });
  console.log("[worker] rhythm scheduler running");

  if (!env.TELEGRAM_BOT_TOKEN) {
    console.log("[worker] TELEGRAM_BOT_TOKEN missing; bot polling disabled");
    return;
  }

  const bot = createBot();
  await bot.start({
    onStart: (info) =>
      console.log(`[worker] bot @${info.username} polling for updates`),
  });
}

main().catch((err) => {
  console.error("[worker] fatal:", err);
  process.exit(1);
});
