import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "In This Together",
  description: "A shared space for household finances, todos, and family rhythm.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
