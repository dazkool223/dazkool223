"use client";

import { useRef, type CSSProperties } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import Reveal from "@/components/Reveal";
import { studio } from "@/lib/data";

const treks = studio.treks;
const highest = Math.max(...treks.map((t) => t.feet));

/* ------ wide screens: one ridge, left to right, heights to scale ------ */
const WIDTH = 1200;
const HEIGHT = 600;
const GROUND = 570;
const TALLEST = 330;
const COLUMN = WIDTH / treks.length;
const PEAK_OFFSET = 110; // where the summit sits inside its column

const heightOf = (feet: number) => (feet / highest) * TALLEST;

/** Silhouettes as [x within column, share of that peak's height]. */
function profile(feet: number): [number, number][] {
  if (feet > 8000) {
    return [
      [18, 0.5], [40, 0.63], [54, 0.6], [80, 0.84], [92, 0.82],
      [PEAK_OFFSET, 1],
      [126, 0.89], [142, 0.91], [174, 0.67], [196, 0.7], [232, 0.49], [266, 0.45],
    ];
  }
  if (feet > 100) {
    // a fort: scarp, flat top, scarp
    return [
      [10, 0.62], [34, 0.4], [64, 0.7], [84, 0.76],
      [96, 0.99], [PEAK_OFFSET, 1], [158, 0.98],
      [170, 0.74], [204, 0.68], [222, 0.42], [262, 0.2], [290, 0.04],
    ];
  }
  return [[20, 0], [PEAK_OFFSET, 1], [280, 0]];
}

const points = treks.flatMap((t, i) =>
  profile(t.feet).map(([x, share]) => [
    Math.round(i * COLUMN + x),
    Math.round((GROUND - heightOf(t.feet) * share) * 10) / 10,
  ])
);
const ridge = [
  [0, points[0][1] + 14],
  ...points,
  [WIDTH, GROUND],
]
  .map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`)
  .join(" ");

const peaks = treks.map((t, i) => ({
  x: i * COLUMN + PEAK_OFFSET,
  y: GROUND - heightOf(t.feet),
  snow: t.feet > 8000,
}));

/* ------ small screens: the same trail, walked downwards ------ */
function strip(feet: number) {
  const reach = 6 + (feet / highest) * 86;
  const part = (share: number) => 6 + (reach - 6) * share;
  return `M6 0 L${part(0.45)} 8 L${part(0.4)} 12 L${reach} 22 L${part(0.7)} 34 L${part(0.76)} 42 L${part(0.3)} 62 L${part(0.36)} 70 L6 100`;
}

function Chair({ className }: { className?: string }) {
  return (
    <path
      d="M0 0 V-26 M0 -12 H14 V0"
      strokeWidth={2.5}
      className={className}
    />
  );
}

export default function TrailRidge() {
  const ref = useRef<HTMLDivElement>(null);

  // the trail draws itself as you scroll: sideways when wide, downwards when not
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const draw = (target: string, hidden: string, start: string, end: string) =>
        gsap.fromTo(
          target,
          { clipPath: hidden },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            ease: "none",
            scrollTrigger: { trigger: ref.current, start, end, scrub: 1 },
          }
        );
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        draw(".trail-wide", "inset(0% 100% 0% 0%)", "top 75%", "bottom 85%");
      });
      mm.add("(max-width: 1023.98px) and (prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<SVGElement>(".trail-strip").forEach((el) => {
          gsap.fromTo(
            el,
            { clipPath: "inset(0% 0% 100% 0%)" },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              ease: "none",
              scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 70%", scrub: 1 },
            }
          );
        });
      });
    },
    { scope: ref }
  );

  return (
    <div ref={ref} className="relative lg:aspect-[2/1]">
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="trail-wide absolute inset-0 hidden h-full w-full lg:block"
      >
        <path d={`${ridge} V${HEIGHT} H0 Z`} className="fill-accent-dim" opacity={0.5} />
        {/* second pass of the pencil */}
        <path d={ridge} transform="translate(3 6)" className="stroke-ink" strokeWidth={1} opacity={0.35} />
        <path d={ridge} className="stroke-ink" strokeWidth={2.5} />
        {peaks.map((p, i) => (
          <g key={i}>
            {p.snow && (
              <path
                d={`M${p.x - 8} ${p.y + 26} l-9 24 M${p.x + 3} ${p.y + 22} l-11 34 M${p.x + 13} ${p.y + 40} l-9 26 M${p.x + 30} ${p.y + 50} l-10 28`}
                className="stroke-ink"
                strokeWidth={1.5}
                opacity={0.5}
              />
            )}
            <circle cx={p.x} cy={p.y} r={5} className="fill-accent" />
          </g>
        ))}
        <g transform={`translate(${peaks[peaks.length - 1].x + 24} ${GROUND})`}>
          <Chair className="stroke-accent" />
        </g>
      </svg>

      <ol>
        {treks.map((trek, i) => (
          <li
            key={trek.name}
            style={
              {
                "--peak-x": `${(peaks[i].x / WIDTH) * 100}%`,
                // the last label stops at the page margin
                "--label-w": `${Math.min(21, (1 - peaks[i].x / WIDTH) * 100)}%`,
                "--peak-y": `${((HEIGHT - peaks[i].y) / HEIGHT) * 100}%`,
              } as CSSProperties
            }
            className="relative grid grid-cols-[5rem_1fr] gap-x-6 sm:grid-cols-[10rem_1fr] sm:gap-x-10 lg:absolute lg:bottom-[var(--peak-y)] lg:left-[var(--peak-x)] lg:block lg:w-[var(--label-w)] lg:border-l lg:border-line lg:pb-8 lg:pl-4"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              fill="none"
              strokeLinejoin="round"
              className="trail-strip h-full min-h-44 w-full lg:hidden"
            >
              <path d={`${strip(trek.feet)} H0 V0 Z`} className="fill-accent-dim" opacity={0.5} />
              <path
                d={strip(trek.feet)}
                vectorEffect="non-scaling-stroke"
                className="stroke-ink"
                strokeWidth={2}
              />
            </svg>
            {i === treks.length - 1 && (
              <svg
                aria-hidden="true"
                viewBox="-3 -29 20 32"
                fill="none"
                strokeLinecap="round"
                className="absolute left-5 top-7 h-8 w-5 lg:hidden"
              >
                <Chair className="stroke-accent" />
              </svg>
            )}
            <Reveal className="py-6 lg:py-0">
              <h3 className="font-display text-2xl font-medium">{trek.name}</h3>
              <p className="mt-1 font-mono text-xs text-muted">{trek.region}</p>
              <p className="mt-3 font-mono text-sm text-accent">
                ▲ {trek.elevation}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted md:text-base lg:text-sm">
                {trek.note}
              </p>
            </Reveal>
          </li>
        ))}
      </ol>
    </div>
  );
}
