import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  tone = "default",
  className,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: ReactNode;
  tone?: "default" | "green" | "warning" | "danger";
  className?: string;
}) {
  const iconTone =
    tone === "warning"
      ? "bg-[#FDF6E7] text-[#9A6416]"
      : tone === "danger"
        ? "bg-[#FDF0F0] text-[#B84A4A]"
        : "bg-[#EAF5EC] text-[#347A4D]";

  return (
    <div
      className={cn(
        "rounded-2xl border border-[#E5EBE5] bg-white p-4 shadow-[0_1px_2px_rgba(32,40,32,0.03)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#788378] truncate">{label}</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-[#202820] tabular-nums">
            {value}
          </p>
          {sublabel ? (
            <p className="mt-1 text-[11px] sm:text-xs text-[#788378] truncate">{sublabel}</p>
          ) : null}
        </div>
        {icon ? (
          <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", iconTone)}>
            {icon}
          </div>
        ) : null}
      </div>
    </div>
  );
}
