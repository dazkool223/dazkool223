"use client";

import type { PointerEvent } from "react";
import { gsap } from "@/lib/gsap";
import FigurePanel from "./FigurePanel";

const KEY_WIDTH = 44;
const LEFT = 100;
const WHITE = Array.from({ length: 10 }, (_, i) => LEFT + i * KEY_WIDTH);
// gaps (after white key n) that carry a black key, starting from C
const BLACK = [0, 1, 3, 4, 5, 7, 8].map((n) => LEFT + (n + 1) * KEY_WIDTH - 13);
const FOLDS = 5;
const FOLD_HEIGHT = 18;
const BELLOWS_BOTTOM = 176;
const BELLOWS_TOP = BELLOWS_BOTTOM - FOLDS * FOLD_HEIGHT;

const side = (x: number, out: number) =>
  Array.from({ length: FOLDS }, (_, i) => {
    const y = BELLOWS_BOTTOM - i * FOLD_HEIGHT;
    return `${i ? "" : `M${x} ${y} `}L${x + out} ${y - FOLD_HEIGHT / 2} L${x} ${y - FOLD_HEIGHT}`;
  }).join(" ");

const pleats = Array.from({ length: FOLDS }, (_, i) => {
  const y = BELLOWS_BOTTOM - i * FOLD_HEIGHT - FOLD_HEIGHT / 2;
  return `M118 ${y} H522`;
}).join(" ");

const FOLDED = 0.4;
const LID_DROP = FOLDS * FOLD_HEIGHT * (1 - FOLDED);

function build(tl: gsap.core.Timeline, svg: SVGSVGElement) {
  tl.from(".hm-folds", {
    scaleY: FOLDED,
    svgOrigin: `320 ${BELLOWS_BOTTOM}`,
    duration: 1.1,
    ease: "power2.inOut",
  }, 0.2).from(".hm-lid", { y: LID_DROP, duration: 1.1, ease: "power2.inOut" }, 0.2);

  // up the scale and most of the way back
  const keys = svg.querySelectorAll<SVGGElement>(".hm-white");
  [0, 1, 2, 4, 5, 7, 5, 4].forEach((n, i) => {
    const time = 0.7 + i * 0.26;
    tl.fromTo(keys[n], { y: 0 }, { y: 7, duration: 0.09, repeat: 1, yoyo: true, repeatDelay: 0.12, immediateRender: false }, time)
      .fromTo(keys[n].querySelector(".hm-tune"), { opacity: 0 }, { opacity: 1, duration: 0.09, repeat: 1, yoyo: true, repeatDelay: 0.12, immediateRender: false }, time);
  });
}

function press(e: PointerEvent<SVGGElement>) {
  const key = e.currentTarget;
  const svg = key.ownerSVGElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  gsap.fromTo(
    key.lastElementChild,
    { opacity: 1 },
    { opacity: 0, duration: 0.45, ease: "power2.in", overwrite: "auto" }
  );
  if (reduced || !svg) return;

  gsap.fromTo(key, { y: 7 }, { y: 0, duration: 0.45, ease: "power2.in", overwrite: "auto" });
  // each note costs a little air
  gsap.fromTo(
    svg.querySelector(".hm-pump"),
    { y: 0 },
    { y: 5, duration: 0.14, repeat: 1, yoyo: true, overwrite: true }
  );
}

export default function HarmoniumFigure() {
  return (
    <FigurePanel build={build}>
      <g className="hm-pump">
        <g className="hm-folds stroke-ink" strokeWidth={2}>
          <path d={`${side(118, -16)} ${side(522, 16)}`} vectorEffect="non-scaling-stroke" />
          <path d={pleats} opacity={0.35} vectorEffect="non-scaling-stroke" />
        </g>
        <g className="hm-lid">
          <rect x={96} y={BELLOWS_TOP - 20} width={448} height={20} rx={3} className="fill-bg stroke-ink" strokeWidth={2.5} />
          <path d={`M290 ${BELLOWS_TOP - 20} v-10 h60 v10`} className="stroke-accent" strokeWidth={2.5} />
        </g>
      </g>

      {/* the box, with its stops */}
      <rect x={76} y={176} width={488} height={180} rx={4} className="fill-bg stroke-ink" strokeWidth={2.5} />
      {[140, 200, 260, 380, 440, 500].map((x) => (
        <circle key={x} cx={x} cy={196} r={6} className="stroke-accent" strokeWidth={2} />
      ))}

      {WHITE.map((x) => (
        // outer group belongs to the scroll, inner group to the visitor
        <g key={x} className="hm-white">
          <g data-cursor onPointerEnter={press} onPointerDown={press}>
            <rect x={x} y={216} width={KEY_WIDTH} height={122} rx={3} className="fill-surface stroke-ink" strokeWidth={2} />
            <rect x={x} y={216} width={KEY_WIDTH} height={122} rx={3} opacity={0} className="hm-tune fill-accent" />
            <rect x={x} y={216} width={KEY_WIDTH} height={122} rx={3} opacity={0} className="fill-accent" />
          </g>
        </g>
      ))}
      {BLACK.map((x) => (
        <g key={x} data-cursor onPointerEnter={press} onPointerDown={press}>
          <rect x={x} y={216} width={26} height={72} rx={2} className="fill-ink" />
          <rect x={x} y={216} width={26} height={72} rx={2} opacity={0} className="fill-accent" />
        </g>
      ))}
    </FigurePanel>
  );
}
