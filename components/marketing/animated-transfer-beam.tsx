"use client";

import { motion, useReducedMotion } from "motion/react";
import { Globe, Laptop, Lock, Smartphone, Zap } from "lucide-react";

interface AnimatedTransferBeamProps {
  source: { label: string; sublabel: string; kind: "phone" | "laptop" | "globe" };
  target: { label: string; sublabel: string; kind: "phone" | "laptop" | "globe" };
}

function NodeIcon({ kind }: { kind: "phone" | "laptop" | "globe" }) {
  if (kind === "phone") return <Smartphone className="h-5 w-5 text-accent" aria-hidden="true" />;
  if (kind === "globe") return <Globe className="h-5 w-5 text-accent" aria-hidden="true" />;
  return <Laptop className="h-5 w-5 text-accent" aria-hidden="true" />;
}

/**
 * Magic UI / Aceternity inspired animated beam showing encrypted browser-to-browser
 * packet flow between two device nodes, themed strictly to Byzo Share's phosphor-teal palette.
 */
export function AnimatedTransferBeam({
  source,
  target,
}: AnimatedTransferBeamProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="glass-panel relative overflow-hidden rounded-[var(--radius-xl)] p-5 sm:p-7">
      {/* Subtle calibrated background grid (Aceternity-style architectural grid) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          maskImage:
            "radial-gradient(ellipse 75% 70% at 50% 50%, black 40%, transparent 100%)",
        }}
      />

      <div className="relative z-10 grid grid-cols-[minmax(0,1fr)_minmax(80px,1.1fr)_minmax(0,1fr)] items-center gap-2 sm:gap-4">
        {/* Source Device Node */}
        <div className="flex flex-col items-center rounded-[var(--radius-lg)] border border-border-strong bg-surface/90 p-3.5 text-center shadow-sm sm:p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-accent/35 bg-accent-soft">
            <NodeIcon kind={source.kind} />
          </span>
          <span className="mt-2.5 font-display text-xs font-semibold text-foreground sm:text-sm">
            {source.label}
          </span>
          <span className="tabular-telemetry mt-0.5 text-[11px] text-muted-foreground">
            {source.sublabel}
          </span>
        </div>

        {/* Animated SVG Beam */}
        <div className="relative flex flex-col items-center justify-center">
          <svg
            viewBox="0 0 220 64"
            className="h-16 w-full overflow-visible"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="byzo-beam-grad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0" />
                <stop offset="50%" stopColor="var(--accent)" stopOpacity="1" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Upper forward track */}
            <path
              d="M 4 24 Q 110 4 216 24"
              stroke="var(--border-strong)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {!prefersReducedMotion && (
              <motion.path
                d="M 4 24 Q 110 4 216 24"
                stroke="url(#byzo-beam-grad)"
                strokeWidth="3"
                strokeLinecap="round"
                initial={{ pathLength: 0.25, pathOffset: 0 }}
                animate={{ pathOffset: [0, 1] }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  ease: "linear",
                }}
              />
            )}

            {/* Lower return ACK track */}
            <path
              d="M 216 40 Q 110 60 4 40"
              stroke="var(--border)"
              strokeWidth="1.5"
              strokeDasharray="4 5"
              strokeLinecap="round"
            />
            {!prefersReducedMotion && (
              <motion.path
                d="M 216 40 Q 110 60 4 40"
                stroke="url(#byzo-beam-grad)"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ pathLength: 0.2, pathOffset: 0 }}
                animate={{ pathOffset: [0, 1] }}
                transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  ease: "linear",
                  delay: 0.6,
                }}
              />
            )}
          </svg>

          <div className="mt-1 inline-flex items-center gap-1 rounded-full border border-accent/35 bg-surface/95 px-2.5 py-0.5 font-mono text-[10px] font-medium text-accent">
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            <span>DTLS P2P</span>
            <Zap className="h-2.5 w-2.5" aria-hidden="true" />
          </div>
        </div>

        {/* Target Device Node */}
        <div className="flex flex-col items-center rounded-[var(--radius-lg)] border border-border-strong bg-surface/90 p-3.5 text-center shadow-sm sm:p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-accent/35 bg-accent-soft">
            <NodeIcon kind={target.kind} />
          </span>
          <span className="mt-2.5 font-display text-xs font-semibold text-foreground sm:text-sm">
            {target.label}
          </span>
          <span className="tabular-telemetry mt-0.5 text-[11px] text-muted-foreground">
            {target.sublabel}
          </span>
        </div>
      </div>
    </div>
  );
}
