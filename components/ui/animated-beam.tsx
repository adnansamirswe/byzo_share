"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface AnimatedBeamProps {
  className?: string;
  containerRef: React.RefObject<HTMLElement | null>;
  fromNodeId: string;
  toNodeId: string;
  curvature?: number;
  pathColor?: string;
  pathWidth?: number;
  pathOpacity?: number;
  gradientStartColor?: string;
  gradientStopColor?: string;
  delay?: number;
  duration?: number;
  dashed?: boolean;
}

interface BeamGeometry {
  width: number;
  height: number;
  pathD: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

/**
 * Magic UI AnimatedBeam — measures exact DOM circle centers via ResizeObserver
 * and animates a crisp `motion.linearGradient` along the true 2D vector from
 * source circle center to destination circle center.
 */
export function AnimatedBeam({
  className,
  containerRef,
  fromNodeId,
  toNodeId,
  curvature = 22,
  duration = 1.6,
  delay = 0,
  pathColor = "rgba(255, 255, 255, 0.14)",
  pathWidth = 2,
  pathOpacity = 1,
  gradientStartColor = "#01cfbe",
  gradientStopColor = "#8bf9ee",
  dashed = false,
}: AnimatedBeamProps) {
  const id = React.useId();
  const prefersReducedMotion = useReducedMotion();
  const [geo, setGeo] = React.useState<BeamGeometry | null>(null);

  React.useEffect(() => {
    const updatePath = () => {
      const container = containerRef.current;
      if (!container) return;

      const fromEl = container.querySelector<HTMLElement>(
        `[data-beam-node="${CSS.escape(fromNodeId)}"]`,
      );
      const toEl = container.querySelector<HTMLElement>(
        `[data-beam-node="${CSS.escape(toNodeId)}"]`,
      );
      if (!fromEl || !toEl) return;

      const containerRect = container.getBoundingClientRect();
      const rectA = fromEl.getBoundingClientRect();
      const rectB = toEl.getBoundingClientRect();

      const startX = rectA.left - containerRect.left + rectA.width / 2;
      const startY = rectA.top - containerRect.top + rectA.height / 2;
      const endX = rectB.left - containerRect.left + rectB.width / 2;
      const endY = rectB.top - containerRect.top + rectB.height / 2;

      const midX = (startX + endX) / 2;
      const midY = (startY + endY) / 2;
      const dx = endX - startX;
      const dy = endY - startY;
      const len = Math.hypot(dx, dy) || 1;

      const controlX = midX - (dy / len) * curvature;
      const controlY = midY + (dx / len) * curvature;

      setGeo({
        width: containerRect.width,
        height: containerRect.height,
        pathD: `M ${startX.toFixed(1)},${startY.toFixed(1)} Q ${controlX.toFixed(1)},${controlY.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}`,
        startX,
        startY,
        endX,
        endY,
      });
    };

    const resizeObserver = new ResizeObserver(updatePath);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    updatePath();
    const raf = requestAnimationFrame(updatePath);

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
    };
  }, [containerRef, fromNodeId, toNodeId, curvature]);

  if (!geo || geo.width === 0) return null;

  const dx = geo.endX - geo.startX;
  const dy = geo.endY - geo.startY;
  // Pulse segment length = 35% of vector, sweeping cleanly from before start -> past end
  const x1Start = geo.startX - dx * 0.35;
  const y1Start = geo.startY - dy * 0.35;
  const x2Start = geo.startX;
  const y2Start = geo.startY;

  const x1End = geo.endX;
  const y1End = geo.endY;
  const x2End = geo.endX + dx * 0.35;
  const y2End = geo.endY + dy * 0.35;

  return (
    <svg
      fill="none"
      width={geo.width}
      height={geo.height}
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "pointer-events-none absolute left-0 top-0 transform-gpu",
        className,
      )}
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      aria-hidden="true"
    >
      {/* Crisp hairline base track */}
      <path
        d={geo.pathD}
        stroke={pathColor}
        strokeWidth={pathWidth}
        strokeOpacity={pathOpacity}
        strokeLinecap="round"
        strokeDasharray={dashed ? "4 6" : undefined}
      />

      {/* Animated Magic UI beam gradient */}
      <path
        d={geo.pathD}
        strokeWidth={pathWidth}
        stroke={`url(#${id})`}
        strokeOpacity="1"
        strokeLinecap="round"
      />

      <defs>
        {prefersReducedMotion ? (
          <linearGradient
            id={id}
            gradientUnits="userSpaceOnUse"
            x1={geo.startX}
            y1={geo.startY}
            x2={geo.endX}
            y2={geo.endY}
          >
            <stop stopColor={gradientStartColor} stopOpacity="0.2" />
            <stop offset="50%" stopColor={gradientStartColor} stopOpacity="0.9" />
            <stop offset="100%" stopColor={gradientStopColor} stopOpacity="0.2" />
          </linearGradient>
        ) : (
          <motion.linearGradient
            id={id}
            gradientUnits="userSpaceOnUse"
            initial={{
              x1: x1Start,
              y1: y1Start,
              x2: x2Start,
              y2: y2Start,
            }}
            animate={{
              x1: [x1Start, x1End],
              y1: [y1Start, y1End],
              x2: [x2Start, x2End],
              y2: [y2Start, y2End],
            }}
            transition={{
              delay,
              duration,
              ease: [0.16, 1, 0.3, 1],
              repeat: Infinity,
              repeatDelay: 0.15,
            }}
          >
            <stop offset="0%" stopColor={gradientStartColor} stopOpacity="0" />
            <stop offset="35%" stopColor={gradientStartColor} stopOpacity="1" />
            <stop offset="70%" stopColor={gradientStopColor} stopOpacity="1" />
            <stop offset="100%" stopColor={gradientStopColor} stopOpacity="0" />
          </motion.linearGradient>
        )}
      </defs>
    </svg>
  );
}
