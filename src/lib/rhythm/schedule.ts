import { DateTime } from "luxon";
import { DAILY_BRIEFING_GRACE_MINUTES } from "./defaults";

export function localDateFor(
  timezone: string,
  now: DateTime = DateTime.now(),
): string {
  return now.setZone(timezone).toFormat("yyyy-LL-dd");
}

export function isDailyBriefingDue(opts: {
  timezone: string;
  briefingTime: string;
  now?: DateTime;
  graceMinutes?: number;
}): string | null {
  const local = (opts.now ?? DateTime.now()).setZone(opts.timezone);
  const target = parseTime(opts.briefingTime);
  if (!target) return null;

  const minutesNow = local.hour * 60 + local.minute;
  const minutesTarget = target.hour * 60 + target.minute;
  const grace = opts.graceMinutes ?? DAILY_BRIEFING_GRACE_MINUTES;

  if (minutesNow >= minutesTarget && minutesNow < minutesTarget + grace) {
    return local.toFormat("yyyy-LL-dd");
  }

  return null;
}

export function validTimeOrDefault(value: string, fallback: string): string {
  return parseTime(value) ? value : fallback;
}

function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return { hour, minute };
}
