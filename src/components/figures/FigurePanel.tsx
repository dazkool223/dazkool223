"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

type BuildFigure = (tl: gsap.core.Timeline, svg: SVGSVGElement) => void;

const START = 0.75; // panel top, as a share of the viewport height

/** Scroll distance the drawing is spread over. Larger is slower. */
function drawDistance(panel: HTMLElement) {
  const vh = window.innerHeight;
  const track = panel.closest<HTMLElement>(".figure-track");
  const held = track?.firstElementChild as HTMLElement | null | undefined;
  const hold = track && held ? track.offsetHeight - held.offsetHeight : 0;

  if (held && hold > 40) {
    // travel up to the resting place, then most of the time spent held there
    const inset =
      panel.getBoundingClientRect().top - held.getBoundingClientRect().top;
    const restingTop = parseFloat(getComputedStyle(held).top) + inset;
    return vh * START - restingTop + hold * 0.85;
  }
  // nothing is held (small screens): finish with the panel's middle high up
  return vh * (START - 0.27) + panel.offsetHeight / 2;
}

/**
 * Drawing board for a project figure. The SVG markup is the *finished*
 * drawing; `build` describes how it gets there using from/fromTo tweens, and
 * the visitor's scroll drives that timeline forwards and backwards. With
 * reduced motion, `build` never runs and the finished drawing is simply there.
 *
 * `build` must be defined at module level: it is only read on mount.
 */
export default function FigurePanel({
  build,
  children,
}: {
  build: BuildFigure;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const svg = ref.current?.querySelector("svg");
        if (!svg) return;
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: ref.current,
            start: `top ${START * 100}%`,
            end: () => `+=${ref.current ? drawDistance(ref.current) : 0}`,
            scrub: 1,
          },
        });
        build(tl, svg);
      });
    },
    { scope: ref }
  );

  return (
    <div ref={ref} aria-hidden="true" className="fig-frame bg-surface/60">
      <svg
        viewBox="0 0 640 400"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="block h-auto w-full select-none overflow-hidden"
      >
        {children}
      </svg>
    </div>
  );
}
