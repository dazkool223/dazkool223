"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { freehand, type Point } from "@/lib/freehand";

export type PenMarkKind = "underline" | "circle" | "highlight";

const HEIGHT = 30;

/** Guide points for a phrase `w` units wide and HEIGHT tall. */
const shapes: Record<PenMarkKind, (w: number) => Point[]> = {
  // there and halfway back again
  underline: (w) => [
    [1, 30], [w * 0.35, 28], [w * 0.7, 30], [w + 3, 27],
    [w * 0.8, 33], [w * 0.4, 34],
  ],
  // the ends never quite meet
  circle: (w) => [
    [w * 0.24, 0], [-4, 9], [-3, 26], [w * 0.3, 35], [w * 0.72, 35],
    [w + 5, 25], [w + 4, 7], [w * 0.7, -4], [w * 0.3, -5], [w * 0.05, 3],
  ],
  highlight: (w) => {
    const passes = Math.round(w / 15);
    return Array.from({ length: passes * 2 }, (_, i): Point => [
      ((i + (i % 2 ? 1.2 : 0)) / (passes * 2)) * w,
      i % 2 ? 7 : 25,
    ]);
  },
};

/** Marks a short phrase by hand as it scrolls past. Phrases never wrap. */
export default function PenMark({
  kind,
  children,
}: {
  kind: PenMarkKind;
  children: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "path",
          { strokeDashoffset: 1.02 },
          {
            strokeDashoffset: 0,
            ease: "none",
            scrollTrigger: {
              trigger: ref.current,
              start: "top 72%",
              end: "top 42%",
              scrub: 1,
            },
          }
        );
      });
    },
    { scope: ref }
  );

  const width = children.length * 10;

  return (
    <span ref={ref} className="relative isolate whitespace-nowrap text-ink">
      {children}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${width} ${HEIGHT}`}
        preserveAspectRatio="none"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-visible stroke-accent"
      >
        <path
          d={freehand(shapes[kind](width), children.length)}
          pathLength={1}
          strokeDasharray="1 2"
          strokeWidth={kind === "highlight" ? 8 : 2.5}
          opacity={kind === "highlight" ? 0.32 : 1}
        />
      </svg>
    </span>
  );
}
