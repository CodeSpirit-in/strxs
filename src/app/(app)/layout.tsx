import type { ReactNode } from "react";
import { getAuthContext } from "@/lib/auth";
import { getChallengeDayInfo } from "@/lib/date";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({ children }: { children: ReactNode }) {
  const ctx = await getAuthContext({ requireOnboarding: true });
  const duration = ctx.activeChallenge?.duration_days ?? 90;
  const startDate = ctx.activeChallenge?.start_date ?? ctx.todayStr;
  const dayInfo = getChallengeDayInfo(startDate, duration, ctx.todayStr);

  return (
    <AppShell
      userId={ctx.userId}
      userName={ctx.profile.full_name}
      userEmail={ctx.email}
      timezone={ctx.profile.timezone || "Asia/Kolkata"}
      challengeName={ctx.activeChallenge?.name ?? "CHANGE MYSELF – 90 DAYS"}
      challengeDay={dayInfo.currentDay}
      challengeDuration={duration}
    >
      {children}
    </AppShell>
  );
}
