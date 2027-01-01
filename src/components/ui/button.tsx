import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[#005929] text-white shadow-sm hover:bg-[#00834A] dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400",
        gold:
          "bg-gradient-to-r from-[#d97706] to-[#f59e0b] text-white shadow-sm hover:opacity-95",
        destructive:
          "bg-destructive text-white shadow-sm hover:opacity-90",
        outline:
          "border border-border bg-white/70 text-foreground hover:bg-white dark:bg-white/5 dark:hover:bg-white/10",
        ghost:
          "text-foreground hover:bg-emerald-50/70 hover:text-[#005929] dark:hover:bg-white/10 dark:hover:text-emerald-300",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-[11px]",
        lg: "h-10 rounded-xl px-6 text-sm",
        icon: "h-9 w-9",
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
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
