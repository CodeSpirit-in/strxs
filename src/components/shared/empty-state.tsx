import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3DFD3] bg-white/60 px-6 py-10 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF5EC] text-[#4F9D69]">
        {icon}
      </div>
      <h4 className="text-sm font-semibold text-[#202820]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs sm:text-sm text-[#788378]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
