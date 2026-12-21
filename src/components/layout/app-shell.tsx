"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  Home,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  Timer,
  Wallet,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { logoutAction } from "@/actions/auth";
import { NotificationBell } from "./notification-bell";
import { PwaInstallButton } from "@/components/shared/pwa-install-prompt";
import { ActiveReminderMonitor } from "@/components/shared/active-reminder-monitor";
import { GlobalAlarmBanner } from "@/components/shared/global-alarm-banner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const NAV_ITEMS = [
  { href: "/", label: "Home", shortLabel: "Home", icon: Home },
  { href: "/routine", label: "My Routine", shortLabel: "Routine", icon: CalendarClock },
  { href: "/learning", label: "Learning", shortLabel: "Learn", icon: BookOpen },
  { href: "/finance", label: "Finance", shortLabel: "Finance", icon: Wallet },
  { href: "/progress", label: "Progress", shortLabel: "Progress", icon: BarChart3 },
  { href: "/journal", label: "Journal", shortLabel: "Journal", icon: NotebookPen },
  { href: "/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
];

const MOBILE_PRIMARY = NAV_ITEMS.slice(0, 4); // Home, Routine, Learn, Finance
const MOBILE_MORE = NAV_ITEMS.slice(4); // Progress, Journal, Settings

function isRouteActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  userId,
  userName,
  userEmail,
  timezone,
  challengeName,
  challengeDay,
  challengeDuration,
  children,
}: {
  userId: string;
  userName: string;
  userEmail: string;
  timezone: string;
  challengeName: string;
  challengeDay: number;
  challengeDuration: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreActive = MOBILE_MORE.some((item) => isRouteActive(pathname, item.href));

  return (
    <div className="min-h-screen bg-[#F7FAF7] text-[#202820] flex">
      <ActiveReminderMonitor userId={userId} timezone={timezone} />
      <GlobalAlarmBanner />
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 border-r border-[#E5EBE5] bg-white z-30">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#E5EBE5] px-5">
          <Image
            src="/icons/icon-192.png"
            alt="Strxs"
            width={36}
            height={36}
            className="h-9 w-9 rounded-xl shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-[#202820] truncate">
              Strxs
            </p>
            <p className="text-[10px] font-medium text-[#4F9D69] truncate">
              Task Tracker &amp; Efficiency
            </p>
          </div>
        </div>

        {/* Challenge Progress Pill */}
        <div className="mx-4 mt-4 rounded-2xl border border-[#DCEADF] bg-[#EAF5EC] px-3.5 py-3">
          <p className="text-[11px] font-medium text-[#347A4D] truncate">{challengeName}</p>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-lg font-bold text-[#202820] tabular-nums">
              Day {challengeDay}
              <span className="text-xs font-medium text-[#607060]"> / {challengeDuration}</span>
            </span>
            <span className="text-[11px] font-semibold text-[#347A4D] tabular-nums">
              {Math.max(0, challengeDuration - challengeDay)} left
            </span>
          </div>
        </div>

        <nav className="mt-4 flex-1 space-y-1 px-3 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#EAF5EC] text-[#347A4D] font-semibold"
                    : "text-[#586458] hover:bg-[#F3F8F4] hover:text-[#202820]"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-[#4F9D69]" : "text-[#788378]")} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-3 pb-3 space-y-2">
          <Link
            href="/learning?tab=timer"
            className="flex items-center justify-center gap-2 rounded-xl border border-[#DCEADF] bg-[#F7FAF7] px-3 py-2.5 text-xs font-semibold text-[#347A4D] transition-colors hover:bg-[#EAF5EC]"
          >
            <Timer className="h-4 w-4" />
            <span>Open Focus Timer</span>
          </Link>
          <PwaInstallButton variant="sidebar" />
        </div>

        {/* User Footer */}
        <div className="border-t border-[#E5EBE5] p-3">
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF5EC] text-xs font-semibold text-[#347A4D]">
              {getInitials(userName, userEmail)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#202820] truncate">
                {userName || "Member"}
              </p>
              <p className="text-[11px] text-[#788378] truncate">{userEmail}</p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                title="Log out"
                aria-label="Log out"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#788378] hover:bg-[#FDF0F0] hover:text-[#B84A4A] transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 sm:h-16 items-center justify-between border-b border-[#E5EBE5] bg-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Image
              src="/icons/icon-192.png"
              alt="Strxs"
              width={32}
              height={32}
              className="h-8 w-8 rounded-xl lg:hidden shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#202820] truncate lg:hidden">
                Strxs
              </p>
              <p className="hidden lg:block text-sm font-medium text-[#788378] truncate">
                <span className="font-semibold text-[#202820]">Strxs</span> – Daily Task Tracker &amp; Increase Efficiency ·{" "}
                <span className="font-semibold text-[#347A4D] tabular-nums">
                  Day {challengeDay} / {challengeDuration}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex lg:hidden items-center rounded-full bg-[#EAF5EC] px-2.5 py-1 text-[11px] font-semibold text-[#347A4D] tabular-nums">
              Day {challengeDay}/{challengeDuration}
            </span>
            <Link
              href="/learning?tab=timer"
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5EBE5] bg-white px-3 text-xs font-medium text-[#347A4D] hover:bg-[#EAF5EC] transition-colors"
            >
              <Timer className="h-3.5 w-3.5" />
              <span>Timer</span>
            </Link>
            <NotificationBell userId={userId} />
            <Link
              href="/settings"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EAF5EC] text-xs font-semibold text-[#347A4D] lg:hidden shrink-0"
              aria-label="Profile & Settings"
            >
              {getInitials(userName, userEmail)}
            </Link>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-24 lg:pb-10">
          <PwaInstallButton variant="banner" />
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Menu Bar */}
      <nav
        aria-label="Mobile tab menu"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-[#E5EBE5] bg-white/95 backdrop-blur pb-safe lg:hidden"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {MOBILE_PRIMARY.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active ? "text-[#347A4D]" : "text-[#788378]"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                    active ? "bg-[#EAF5EC]" : "bg-transparent"
                  )}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="truncate leading-none">{item.shortLabel}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer",
              isMoreActive ? "text-[#347A4D]" : "text-[#788378]"
            )}
          >
            <span
              className={cn(
                "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                isMoreActive ? "bg-[#EAF5EC]" : "bg-transparent"
              )}
            >
              <Menu className="h-4.5 w-4.5" />
            </span>
            <span className="truncate leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Menu Modal */}
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>All Sections</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {MOBILE_MORE.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-2xl border p-4 text-xs font-semibold transition-colors",
                    active
                      ? "border-[#4F9D69] bg-[#EAF5EC] text-[#347A4D]"
                      : "border-[#E5EBE5] bg-[#FAFCFA] text-[#202820] hover:bg-[#EAF5EC]"
                  )}
                >
                  <Icon className="h-5 w-5 text-[#4F9D69]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <Link
              href="/learning?tab=timer"
              onClick={() => setMoreOpen(false)}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#E5EBE5] bg-[#FAFCFA] p-4 text-xs font-semibold text-[#202820] hover:bg-[#EAF5EC]"
            >
              <Timer className="h-5 w-5 text-[#4F9D69]" />
              <span>Focus Timer</span>
            </Link>
            <PwaInstallButton variant="menu" />
          </div>
          <div className="border-t border-[#E5EBE5] pt-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#202820] truncate">{userName || "Member"}</p>
              <p className="text-[11px] text-[#788378] truncate">{userEmail}</p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e9c8c8] bg-[#FDF0F0] px-3 py-2 text-xs font-semibold text-[#B84A4A] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
