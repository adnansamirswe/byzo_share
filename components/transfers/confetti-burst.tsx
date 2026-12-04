"use client";

import { motion, useReducedMotion } from "motion/react";

const PARTICLES = [
  { x: -42, y: -38, r: 28, color: "#01cfbe", size: 6 },
  { x: -24, y: -52, r: -18, color: "#38bdf8", size: 5 },
  { x: 0, y: -56, r: 12, color: "#f5a623", size: 6 },
  { x: 26, y: -48, r: -30, color: "#01cfbe", size: 5 },
  { x: 44, y: -34, r: 40, color: "#a3e635", size: 6 },
  { x: -48, y: -12, r: -45, color: "#f5a623", size: 5 },
  { x: 50, y: -10, r: 35, color: "#38bdf8", size: 5 },
  { x: -30, y: 18, r: 22, color: "#01cfbe", size: 4 },
  { x: 32, y: 16, r: -25, color: "#fb7185", size: 4 },
] as const;

export function ConfettiBurst() {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) return null;

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-0 w-0"
    >
      {PARTICLES.map((p, idx) => (
        <motion.span
          key={idx}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
          animate={{
            x: p.x,
            y: p.y,
            scale: [0, 1.1, 0.8],
            opacity: [1, 1, 0],
            rotate: p.r,
          }}
          transition={{
            duration: 0.72,
            ease: [0.22, 1, 0.36, 1],
            delay: idx * 0.015,
          }}
          className="absolute rounded-[2px]"
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
          }}
        />
      ))}
    </span>
  );
}
