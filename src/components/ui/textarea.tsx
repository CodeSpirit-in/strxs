import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[84px] w-full rounded-xl border border-[#E5EBE5] bg-white px-3.5 py-2.5 text-sm text-[#202820] placeholder:text-[#9aa49a] transition-colors focus-visible:outline-none focus-visible:border-[#4F9D69] focus-visible:ring-2 focus-visible:ring-[#4F9D69]/20 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
