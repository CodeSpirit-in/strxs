import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F9D69]/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#4F9D69] text-white hover:bg-[#347A4D] shadow-[0_1px_2px_rgba(32,40,32,0.08)]",
        secondary: "bg-[#EAF5EC] text-[#347A4D] hover:bg-[#dceee0]",
        outline: "border border-[#E5EBE5] bg-white text-[#202820] hover:bg-[#F7FAF7] hover:border-[#d1ddd1]",
        ghost: "text-[#202820] hover:bg-[#EAF5EC]/70 hover:text-[#347A4D]",
        destructive: "bg-[#B84A4A] text-white hover:bg-[#993b3b]",
        destructiveOutline: "border border-[#e9c8c8] bg-[#FDF0F0] text-[#B84A4A] hover:bg-[#f9e1e1]",
        link: "text-[#347A4D] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-5 text-sm",
        icon: "h-10 w-10",
        iconSm: "h-8 w-8 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
