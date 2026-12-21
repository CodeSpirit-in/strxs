import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ reconfigure?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getAuthContext({ requireOnboarding: false });
  if (ctx.profile.onboarding_completed && params.reconfigure !== "1") {
    redirect("/");
  }

  return (
    <OnboardingWizard
      initialName={ctx.profile.full_name}
      defaultStartDate={ctx.todayStr}
      defaultTimezone={ctx.profile.timezone || "Asia/Kolkata"}
    />
  );
}
