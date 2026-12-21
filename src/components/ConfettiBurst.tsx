"use client";

import type { CSSProperties } from "react";

const PARTICLES = [
  { dx: -44, dy: -52, rot: -110, color: "#10b981", size: 6 },
  { dx: 38, dy: -58, rot: 95, color: "#f59e0b", size: 6 },
  { dx: -64, dy: -22, rot: -75, color: "#0d9488", size: 5 },
  { dx: 62, dy: -24, rot: 120, color: "#34d399", size: 5 },
  { dx: -26, dy: -70, rot: -145, color: "#fbbf24", size: 5 },
  { dx: 20, dy: -74, rot: 140, color: "#0284c7", size: 5 },
  { dx: -52, dy: 8, rot: -45, color: "#f43f5e", size: 4 },
  { dx: 54, dy: 12, rot: 60, color: "#10b981", size: 4 },
  { dx: -12, dy: -46, rot: 45, color: "#14b8a6", size: 6 },
  { dx: 14, dy: -40, rot: -55, color: "#f59e0b", size: 5 },
  { dx: -32, dy: -32, rot: 110, color: "#34d399", size: 4 },
  { dx: 34, dy: -36, rot: -120, color: "#fbbf24", size: 4 },
];

export function ConfettiBurst({ triggerKey }: { triggerKey: number }) {
  if (triggerKey === 0) return null;

  return (
    <div
      key={triggerKey}
      aria-hidden="true"
      className="pointer-events-none fixed top-1/3 left-1/2 z-[90] h-0 w-0 -translate-x-1/2"
    >
      {PARTICLES.map((p, i) => {
        const style: CSSProperties = {
          width: p.size,
          height: p.size,
          backgroundColor: p.color,
          borderRadius: i % 2 === 0 ? "9999px" : "2px",
          animation: `dm-confetti ${620 + (i % 4) * 90}ms cubic-bezier(0.16, 1, 0.3, 1) forwards`,
          ["--dx" as string]: `${p.dx * 1.45}px`,
          ["--dy" as string]: `${p.dy * 1.35}px`,
          ["--rot" as string]: `${p.rot}deg`,
        };
        return <span key={i} className="absolute -top-1 -left-1 block" style={style} />;
      })}
    </div>
  );
}
