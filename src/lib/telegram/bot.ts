import { Bot } from "grammy";
import { DateTime } from "luxon";
import { and, asc, eq, ilike } from "drizzle-orm";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import {
  categories,
  expenses,
  households,
  messages,
  todos,
  users,
} from "@/lib/db/schema";
import { findHouseholdByCode } from "@/lib/household";
import { parseCents, formatCents } from "@/lib/money";
import { formatDailyBriefing, normalizeTaskSlug } from "@/lib/rhythm/format";
import {
  completeAssignment,
  getOrCreateDailyAssignments,
  listRhythmMembers,
  suggestAnotherRecipe,
  skipAssignment,
  swapAssignment,
} from "@/lib/rhythm/repo";
import { localDateFor } from "@/lib/rhythm/schedule";

export function createBot(): Bot {
  if (!env.TELEGRAM_BOT_TOKEN) {
    throw new Error("TELEGRAM_BOT_TOKEN is required to start the Telegram bot");
  }

  const bot = new Bot(env.TELEGRAM_BOT_TOKEN);

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "Hi. Add me to your family group, then send /link <invite-code> there. In private chat, send /linkuser <your-email> to connect your app user.",
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      [
        "/link <invite-code> - connect this Telegram group to a household",
        "/linkuser <email> - connect your Telegram user to your app account",
        "/spent <amount> <category> [note] - log an expense",
        "/todo [task] - add a task, or list open tasks",
        "/done <number|task> - finish a todo or rhythm duty",
        "/today - show today's family rhythm",
        "/recipes - suggest another dinner",
        "/skip <task> - skip a rhythm duty",
        "/swap <task> <name-or-email> - assign a rhythm duty to someone else",
      ].join("\n"),
    );
  });

  bot.command("link", async (ctx) => {
    const code = commandText(ctx);
    if (!code) {
      await ctx.reply("Send /link <invite-code> in the Telegram group.");
      return;
    }

    const household = await findHouseholdByCode(code);
    if (!household) {
      await ctx.reply("That invite code did not match a household.");
      return;
    }

    await db
      .update(households)
      .set({ telegramChatId: String(ctx.chat.id) })
      .where(eq(households.id, household.id));

    await ctx.reply(`Linked this chat to ${household.name}.`);
  });

  bot.command("linkuser", async (ctx) => {
    const email = commandText(ctx).toLowerCase();
    if (!email) {
      await ctx.reply("Send /linkuser your@email.com in a private chat with me.");
      return;
    }

    const [user] = await db
      .update(users)
      .set({ telegramUserId: String(ctx.from?.id ?? "") })
      .where(eq(users.email, email))
      .returning({ name: users.name, email: users.email });

    await ctx.reply(
      user
        ? `Linked Telegram to ${user.name ?? user.email}.`
        : "I could not find that email in the app.",
    );
  });

  bot.command("spent", async (ctx) => {
    const household = await linkedHousehold(String(ctx.chat.id));
    if (!household) return ctx.reply("Link this group first with /link <invite-code>.");

    const parsed = parseSpent(commandText(ctx));
    if (!parsed) {
      await ctx.reply("Use /spent <amount> <category> [note], like /spent 42.50 groceries milk.");
      return;
    }

    const category = await findOrCreateCategory(household.id, parsed.category);
    const sender = await telegramUser(String(ctx.from?.id ?? ""));
    const spentOn = DateTime.now()
      .setZone(household.timezone)
      .toFormat("yyyy-LL-dd");

    await db.insert(expenses).values({
      householdId: household.id,
      categoryId: category.id,
      amount: parsed.amount,
      spentOn,
      note: parsed.note || null,
      createdBy: sender?.id ?? null,
    });

    await ctx.reply(
      `Logged ${formatCents(parsed.amount, household.currency)} in ${category.name}.`,
    );
  });

  bot.command("todo", async (ctx) => {
    const household = await linkedHousehold(String(ctx.chat.id));
    if (!household) return ctx.reply("Link this group first with /link <invite-code>.");

    const text = commandText(ctx).slice(0, 240);
    const sender = await telegramUser(String(ctx.from?.id ?? ""));
    if (text) {
      await db.insert(todos).values({
        householdId: household.id,
        text,
        createdBy: sender?.id ?? null,
      });
      await ctx.reply("Added.");
      return;
    }

    const open = await listOpenTodos(household.id);
    await ctx.reply(formatTodoList(open));
  });

  bot.command("done", async (ctx) => {
    const household = await linkedHousehold(String(ctx.chat.id));
    if (!household) return ctx.reply("Link this group first with /link <invite-code>.");

    const arg = commandText(ctx);
    if (!arg) {
      await ctx.reply("Use /done <number> for todos, or /done bedtime.");
      return;
    }

    const open = await listOpenTodos(household.id);
    const n = Number(arg);
    if (Number.isInteger(n) && n >= 1 && n <= open.length) {
      const todo = open[n - 1];
      await db
        .update(todos)
        .set({ done: true, doneAt: new Date() })
        .where(and(eq(todos.id, todo.id), eq(todos.householdId, household.id)));
      await ctx.reply(`Done: ${todo.text}`);
      return;
    }

    const localDate = localDateFor(household.timezone);
    await getOrCreateDailyAssignments(household.id, localDate);
    await completeAssignment({
      householdId: household.id,
      localDate,
      taskSlug: normalizeTaskSlug(arg),
    });
    await ctx.reply(`Marked ${arg} done for today's rhythm.`);
  });

  bot.command("today", async (ctx) => {
    const household = await linkedHousehold(String(ctx.chat.id));
    if (!household) return ctx.reply("Link this group first with /link <invite-code>.");

    const localDate = localDateFor(household.timezone);
    const assignments = await getOrCreateDailyAssignments(household.id, localDate);
    await ctx.reply(
      formatDailyBriefing({
        householdName: household.name,
        localDate,
        assignments,
      }),
    );
  });

  bot.command("recipes", async (ctx) => {
    const household = await linkedHousehold(String(ctx.chat.id));
    if (!household) return ctx.reply("Link this group first with /link <invite-code>.");

    const localDate = localDateFor(household.timezone);
    const recipe = await suggestAnotherRecipe(household.id, localDate);
    await ctx.reply(
      recipe
        ? `Dinner idea: ${recipe.title} (${recipe.prepMinutes} min, ${recipe.effort}).`
        : "I could not find another recipe that fits your preferences.",
    );
  });

  bot.command("skip", async (ctx) => {
    const household = await linkedHousehold(String(ctx.chat.id));
    if (!household) return ctx.reply("Link this group first with /link <invite-code>.");

    const taskSlug = normalizeTaskSlug(commandText(ctx));
    if (!taskSlug) {
      await ctx.reply("Use /skip <task>, like /skip cooking.");
      return;
    }

    const sender = await telegramUser(String(ctx.from?.id ?? ""));
    const localDate = localDateFor(household.timezone);
    await getOrCreateDailyAssignments(household.id, localDate);
    await skipAssignment({
      householdId: household.id,
      localDate,
      taskSlug,
      createdBy: sender?.id ?? null,
    });
    await ctx.reply(`Skipped ${taskSlug.replaceAll("_", " ")} for today.`);
  });

  bot.command("swap", async (ctx) => {
    const household = await linkedHousehold(String(ctx.chat.id));
    if (!household) return ctx.reply("Link this group first with /link <invite-code>.");

    const [task, ...assigneeParts] = commandText(ctx).split(/\s+/);
    const assigneeText = assigneeParts.join(" ");
    const member = await findRhythmMember(household.id, assigneeText);
    if (!task || !member) {
      await ctx.reply("Use /swap <task> <name-or-email>, like /swap bedtime Priya.");
      return;
    }

    const sender = await telegramUser(String(ctx.from?.id ?? ""));
    const localDate = localDateFor(household.timezone);
    await getOrCreateDailyAssignments(household.id, localDate);
    await swapAssignment({
      householdId: household.id,
      localDate,
      taskSlug: normalizeTaskSlug(task),
      assignedTo: member.userId,
      createdBy: sender?.id ?? null,
    });
    await ctx.reply(`Assigned ${task} to ${member.displayName}.`);
  });

  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith("/")) return;

    const household = await linkedHousehold(String(ctx.chat.id));
    if (!household) return;

    const sender = await telegramUser(String(ctx.from?.id ?? ""));
    await db
      .insert(messages)
      .values({
        householdId: household.id,
        senderUserId: sender?.id ?? null,
        source: "telegram",
        telegramMessageId: ctx.message.message_id,
        text,
      })
      .onConflictDoNothing();
  });

  bot.catch((err) => console.error("[telegram] bot error:", err));
  return bot;
}

function commandText(ctx: { match?: unknown }): string {
  return typeof ctx.match === "string" ? ctx.match.trim() : "";
}

async function linkedHousehold(telegramChatId: string) {
  return (
    (await db.query.households.findFirst({
      where: eq(households.telegramChatId, telegramChatId),
    })) ?? null
  );
}

async function telegramUser(telegramUserId: string) {
  if (!telegramUserId) return null;
  return (
    (await db.query.users.findFirst({
      where: eq(users.telegramUserId, telegramUserId),
    })) ?? null
  );
}

function parseSpent(input: string):
  | { amount: number; category: string; note: string }
  | null {
  const [amountText, categoryText, ...noteParts] = input.split(/\s+/);
  const amount = parseCents(amountText ?? null);
  if (!amount || !categoryText) return null;

  return {
    amount,
    category: categoryText,
    note: noteParts.join(" "),
  };
}

async function findOrCreateCategory(householdId: string, name: string) {
  const [existing] = await db
    .select()
    .from(categories)
    .where(
      and(
        eq(categories.householdId, householdId),
        ilike(categories.name, name),
      ),
    )
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(categories)
    .values({
      householdId,
      name: titleCase(name),
      sort: 100,
    })
    .returning();
  return created;
}

async function listOpenTodos(householdId: string) {
  return db
    .select()
    .from(todos)
    .where(and(eq(todos.householdId, householdId), eq(todos.done, false)))
    .orderBy(asc(todos.dueOn), asc(todos.createdAt));
}

function formatTodoList(open: Array<{ text: string }>) {
  if (!open.length) return "No open todos.";
  return `Open todos:\n${open.map((todo, i) => `${i + 1}. ${todo.text}`).join("\n")}`;
}

async function findRhythmMember(householdId: string, input: string) {
  const normalized = input.trim().replace(/^@/, "").toLowerCase();
  if (!normalized) return null;

  const members = await listRhythmMembers(householdId);
  return (
    members.find((member) => {
      const values = [
        member.displayName,
        member.email ?? "",
        member.telegramUserId ?? "",
      ].map((value) => value.toLowerCase());
      return values.some((value) => value.includes(normalized));
    }) ?? null
  );
}

function titleCase(value: string) {
  return value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}
