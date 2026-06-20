import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/guards";
import { SignupForm } from "./SignupForm";

export default async function SignupPage() {
  if (await getSessionUser()) redirect("/finances");
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <SignupForm />
      </div>
    </main>
  );
}
