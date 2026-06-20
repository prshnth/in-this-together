"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import {
  createHouseholdForUser,
  findHouseholdByCode,
  joinHouseholdByCode,
} from "@/lib/household";
import type { FormState } from "@/lib/forms";

const schema = z.object({
  mode: z.enum(["create", "join"]),
  householdName: z.string().trim().max(80).optional(),
  inviteCode: z.string().trim().max(16).optional(),
});

export async function createOrJoinAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { mode, householdName, inviteCode } = parsed.data;

  if (mode === "create") {
    if (!householdName) return { error: "Give your household a name." };
    await createHouseholdForUser({ userId: user.id, name: householdName });
  } else {
    if (!inviteCode) return { error: "Enter an invite code." };
    const hh = await findHouseholdByCode(inviteCode);
    if (!hh) return { error: "That invite code didn't match a household." };
    await joinHouseholdByCode({ userId: user.id, code: inviteCode });
  }

  redirect("/finances");
}
