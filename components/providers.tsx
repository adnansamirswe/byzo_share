"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={180}>
        {children}
        <Toaster
          position="bottom-center"
          toastOptions={{
            className:
              "!bg-[var(--surface-elevated)] !text-[var(--foreground)] !border !border-[var(--border-strong)] !shadow-[var(--shadow-floating)] !rounded-[var(--radius-md)] !font-sans",
          }}
        />
      </TooltipProvider>
    </MotionConfig>
  );
}
