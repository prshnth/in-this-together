import type { ComponentProps, ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}

export function Field({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1.5">{children}</div>;
}

export function Label(props: ComponentProps<"label">) {
  const { className = "", ...rest } = props;
  return <label {...rest} className={`text-sm text-zinc-300 ${className}`} />;
}

export function Input(props: ComponentProps<"input">) {
  const { className = "", ...rest } = props;
  return (
    <input
      {...rest}
      className={`rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none placeholder:text-zinc-600 focus:border-zinc-500 ${className}`}
    />
  );
}

export function Button(props: ComponentProps<"button">) {
  const { className = "", ...rest } = props;
  return (
    <button
      {...rest}
      className={`rounded-lg bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 transition hover:bg-white disabled:opacity-60 ${className}`}
    />
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-red-900 bg-red-950/50 px-3 py-2 text-sm text-red-200">
      {children}
    </div>
  );
}
