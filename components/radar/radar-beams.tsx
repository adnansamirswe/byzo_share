"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { TransferSession } from "@/store/use-share-store";

export interface ActiveRadarBeam {
  peerId: string;
  peerName: string;
  xPercent: number;
  yPercent: number;
  transfer: TransferSession;
}

interface RadarBeamsProps {
  beams: ActiveRadarBeam[];
}

const VB_WIDTH = 640;
const VB_HEIGHT = 460;
const CX = VB_WIDTH / 2;
const CY = VB_HEIGHT / 2;

function buildArcPath(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  bendSign: number,
): string {
  const mx = (startX + endX) / 2;
  const my = (startY + endY) / 2;
  const dx = endX - startX;
  const dy = endY - startY;
  const len = Math.hypot(dx, dy) || 1;
  const bend = Math.min(28, len * 0.14) * bendSign;
  const cx = mx - (dy / len) * bend;
  const cy = my + (dx / len) * bend;
  return `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
}

export function RadarBeams({ beams }: RadarBeamsProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <svg
      viewBox={`0 0 ${VB_WIDTH} ${VB_HEIGHT}`}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <filter id="byzo-beam-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <AnimatePresence>
        {beams.map((beam, idx) => {
          const px = (beam.xPercent / 100) * VB_WIDTH;
          const py = (beam.yPercent / 100) * VB_HEIGHT;
          const isOutgoing = beam.transfer.direction === "outgoing";
          const isConnecting = beam.transfer.status === "connecting";
          const isCompleted = beam.transfer.status === "completed";
          const isRelayed = beam.transfer.connectionPath === "relayed";

          const startX = isOutgoing ? CX : px;
          const startY = isOutgoing ? CY : py;
          const endX = isOutgoing ? px : CX;
          const endY = isOutgoing ? py : CY;

          const bendSign = idx % 2 === 0 ? 1 : -1;
          const d = buildArcPath(startX, startY, endX, endY, bendSign);
          const strokeColor = isRelayed && !isCompleted ? "#f5a623" : "#01cfbe";

          return (
            <motion.g
              key={beam.peerId}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Soft wide ambient glow rail */}
              <motion.path
                d={d}
                fill="none"
                stroke={strokeColor}
                strokeOpacity={isCompleted ? 0.32 : 0.16}
                strokeWidth={isCompleted ? 8 : 6}
                strokeLinecap="round"
                filter="url(#byzo-beam-glow)"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              />

              {/* Crisp core connection line */}
              <motion.path
                d={d}
                fill="none"
                stroke={strokeColor}
                strokeOpacity={isConnecting ? 0.45 : isCompleted ? 0.95 : 0.55}
                strokeWidth={isCompleted ? 2.6 : 2}
                strokeLinecap="round"
                strokeDasharray={isConnecting ? "6 7" : undefined}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              />

              {/* Directional flowing energy pulse stream while transferring or connecting */}
              {!prefersReducedMotion && !isCompleted && (
                <>
                  <motion.path
                    d={d}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={3.2}
                    strokeLinecap="round"
                    filter="url(#byzo-beam-glow)"
                    initial={{ pathLength: 0.22, pathOffset: 0, opacity: 0.95 }}
                    animate={{ pathOffset: [0, 1] }}
                    transition={{
                      duration: isConnecting ? 1.6 : 1.05,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                  />
                  <motion.path
                    d={d}
                    fill="none"
                    stroke="#f3f7f7"
                    strokeWidth={2}
                    strokeLinecap="round"
                    initial={{ pathLength: 0.08, pathOffset: 0, opacity: 0.9 }}
                    animate={{ pathOffset: [0, 1] }}
                    transition={{
                      duration: isConnecting ? 1.6 : 1.05,
                      repeat: Infinity,
                      ease: "linear",
                      delay: isConnecting ? 0.8 : 0.52,
                    }}
                  />
                </>
              )}

              {/* Subtle target endpoint pulse ring */}
              {!prefersReducedMotion && !isCompleted && (
                <motion.circle
                  cx={endX}
                  cy={endY}
                  r={10}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={1.8}
                  initial={{ scale: 0.7, opacity: 0.75 }}
                  animate={{ scale: 2.2, opacity: 0 }}
                  transition={{
                    duration: 1.35,
                    repeat: Infinity,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ transformOrigin: `${endX}px ${endY}px` }}
                />
              )}
            </motion.g>
          );
        })}
      </AnimatePresence>
    </svg>
  );
}
