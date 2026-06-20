import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { getActiveHousehold } from "@/lib/household";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getActiveHousehold(user.id)) redirect("/finances");
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <OnboardingForm />
      </div>
    </main>
  );
}
