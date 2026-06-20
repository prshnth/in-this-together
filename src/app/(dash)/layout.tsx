import type { ReactNode } from "react";
import { requireHousehold } from "@/lib/auth/guards";
import { Nav } from "@/components/Nav";

export default async function DashLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { user, household } = await requireHousehold();
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <Nav
        householdName={household.name}
        userName={user.name ?? user.email ?? "You"}
      />
      <main className="flex-1 px-4 py-5">{children}</main>
    </div>
  );
}
