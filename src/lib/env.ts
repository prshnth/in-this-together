import "dotenv/config";
import { z } from "zod";

// Validated, typed access to environment variables. Imported by both the
// Next.js app (server) and the standalone worker process.
const schema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTH_SECRET: z.string().min(1, "AUTH_SECRET is required"),
  // Phase 4 (Telegram chat) — optional until then.
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
});

export const env = schema.parse(process.env);
