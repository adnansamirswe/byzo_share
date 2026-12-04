"use client";

import * as React from "react";
import { useSpring, useMotionValueEvent, useReducedMotion } from "motion/react";

interface AnimatedNumberProps {
  value: number;
  format: (val: number) => string;
  className?: string;
}

export function AnimatedNumber({
  value,
  format,
  className,
}: AnimatedNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const spring = useSpring(value, {
    stiffness: 180,
    damping: 26,
    mass: 0.6,
  });
  const [display, setDisplay] = React.useState(() => format(value));

  React.useEffect(() => {
    if (!prefersReducedMotion) {
      spring.set(value);
    }
  }, [value, spring, prefersReducedMotion]);

  useMotionValueEvent(spring, "change", (latest) => {
    if (!prefersReducedMotion) {
      setDisplay(format(latest));
    }
  });

  return (
    <span className={className}>
      {prefersReducedMotion ? format(value) : display}
    </span>
  );
}
