import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getActiveHousehold } from "@/lib/household";

/** Returns the signed-in user (with id), or null. */
export async function getSessionUser() {
  const session = await auth();
  return session?.user?.id ? session.user : null;
}

/** Redirects to /login when there is no session. */
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Requires a signed-in user who belongs to a household. Sends users with no
 * household to onboarding. The single source of household scoping for the
 * dashboard.
 */
export async function requireHousehold() {
  const user = await requireUser();
  const active = await getActiveHousehold(user.id);
  if (!active) redirect("/onboarding");
  return { user, household: active.household, role: active.role };
}
