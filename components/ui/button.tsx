"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-md)] text-sm font-medium transition-[transform,background-color,border-color,color,box-shadow] duration-150 select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 cursor-pointer min-h-[40px]",
  {
    variants: {
      variant: {
        default:
          "bg-accent text-accent-foreground hover:brightness-105 shadow-[0_1px_0_rgba(255,255,255,0.18)_inset,0_6px_18px_-8px_var(--accent-glow)]",
        secondary:
          "bg-surface-elevated text-foreground border border-border hover:border-[var(--border-strong)] hover:bg-muted/70",
        ghost:
          "text-muted-foreground hover:text-foreground hover:bg-muted/60",
        outline:
          "border border-border bg-transparent text-foreground hover:bg-muted/50 hover:border-[var(--border-strong)]",
        danger:
          "bg-danger text-white hover:brightness-105 shadow-[0_6px_18px_-8px_var(--danger-soft)]",
      },
      size: {
        default: "h-11 px-4 py-2",
        sm: "h-9 min-h-[36px] px-3 text-xs",
        lg: "h-12 px-5 text-base",
        icon: "h-11 w-11 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
