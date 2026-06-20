"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/lib/auth/actions";

const tabs = [
  { href: "/finances", label: "Finances" },
  { href: "/todos", label: "Todos" },
  { href: "/chat", label: "Chat" },
  { href: "/rhythm", label: "Rhythm" },
  { href: "/settings", label: "Settings" },
];

export function Nav({
  householdName,
  userName,
}: {
  householdName: string;
  userName: string;
}) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm font-semibold">{householdName}</span>
        <form action={signOutAction} className="flex items-center gap-3">
          <span className="text-xs text-zinc-500">{userName}</span>
          <button
            type="submit"
            className="text-xs text-zinc-400 underline hover:text-zinc-200"
          >
            Sign out
          </button>
        </form>
      </div>
      <nav className="flex gap-1 px-2 pb-2">
        {tabs.map((t) => {
          const active =
            pathname === t.href || pathname.startsWith(t.href + "/");
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                active
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
