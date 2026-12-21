import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-[#EAF5EC] text-[#347A4D]",
        solid: "bg-[#4F9D69] text-white",
        outline: "border border-[#E5EBE5] bg-white text-[#535e53]",
        neutral: "bg-[#F0F4F0] text-[#5c675c]",
        warning: "bg-[#FDF6E7] text-[#9A6416] border border-[#f2e2bf]",
        danger: "bg-[#FDF0F0] text-[#B84A4A] border border-[#f0d1d1]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
