import Link from "next/link";
import { cn } from "@/lib/utils";

export interface PageTabItem {
  id: string;
  label: string;
  href?: string;
  badge?: string | number;
}

export function PageTabsBar({
  tabs,
  activeTab,
  onTabChange,
  className,
}: {
  tabs: PageTabItem[];
  activeTab: string;
  onTabChange?: (tabId: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border border-[#E5EBE5] bg-white p-1.5 shadow-[0_1px_2px_rgba(32,40,32,0.03)]",
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const baseClasses = cn(
          "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors shrink-0 cursor-pointer",
          isActive
            ? "bg-[#4F9D69] text-white shadow-[0_1px_2px_rgba(52,122,77,0.2)]"
            : "text-[#586458] hover:bg-[#EAF5EC] hover:text-[#347A4D]"
        );

        const content = (
          <>
            <span>{tab.label}</span>
            {tab.badge !== undefined && tab.badge !== null && tab.badge !== "" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                  isActive ? "bg-white/20 text-white" : "bg-[#EAF5EC] text-[#347A4D]"
                )}
              >
                {tab.badge}
              </span>
            )}
          </>
        );

        if (tab.href && !onTabChange) {
          return (
            <Link
              key={tab.id}
              href={tab.href}
              role="tab"
              aria-selected={isActive}
              className={baseClasses}
            >
              {content}
            </Link>
          );
        }

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTabChange?.(tab.id)}
            className={baseClasses}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
