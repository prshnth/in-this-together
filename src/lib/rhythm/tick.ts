import { DateTime } from "luxon";
import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { sendTelegramMessage } from "@/lib/telegram/send";
import { formatDailyBriefing } from "./format";
import {
  claimDailyBriefing,
  getMealPreferences,
  getOrCreateDailyAssignments,
  listHouseholdsWithTelegram,
  markDailyBriefingFailed,
  markDailyBriefingSent,
} from "./repo";
import { isDailyBriefingDue } from "./schedule";

export async function runRhythmTick(now: DateTime = DateTime.now()) {
  const households = await listHouseholdsWithTelegram();

  for (const household of households) {
    if (!household.telegramChatId) continue;

    const prefs = await getMealPreferences(household.id);
    const localDate = isDailyBriefingDue({
      timezone: household.timezone,
      briefingTime: prefs.dailyBriefingTime,
      now,
    });
    if (!localDate) continue;

    const log = await claimDailyBriefing(household.id, localDate);
    if (!log) continue;

    try {
      const assignments = await getOrCreateDailyAssignments(
        household.id,
        localDate,
      );
      const text = formatDailyBriefing({
        householdName: household.name,
        localDate,
        assignments,
      });
      const telegramMessageId = await sendTelegramMessage(
        household.telegramChatId,
        text,
      );

      await db
        .insert(messages)
        .values({
          householdId: household.id,
          senderUserId: null,
          source: "telegram",
          telegramMessageId,
          text,
        })
        .onConflictDoNothing();

      await markDailyBriefingSent(log.id, telegramMessageId);
    } catch (err) {
      await markDailyBriefingFailed(
        log.id,
        err instanceof Error ? err.message : String(err),
      );
    }
  }
}
