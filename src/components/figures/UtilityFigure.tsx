import type { ReactNode } from "react";
import FigurePanel from "./FigurePanel";

const TILE_W = 106;
const TILE_H = 97;

const glyph = (text: string) => (
  <text textAnchor="middle" y={12} fontSize={36} className="fill-ink font-mono">
    {text}
  </text>
);

// where each tool lies before it is put away: [x, y, rotation] offsets
const tools: { icon: ReactNode; mess: [number, number, number] }[] = [
  { icon: glyph("{ }"), mess: [150, 128, -24] },
  { icon: glyph("64"), mess: [196, -52, 31] },
  { icon: glyph("#"), mess: [-262, 92, -16] },
  { icon: glyph(".*"), mess: [92, -108, 19] },
  {
    icon: (
      <g className="stroke-ink" strokeWidth={3}>
        <rect x={-28} y={-22} width={56} height={44} rx={3} />
        <circle cx={-12} cy={-8} r={5} />
        <path d="M-28 16 L-8 0 L4 10 L14 0 L28 12" />
      </g>
    ),
    mess: [-138, 34, 38],
  },
  {
    icon: (
      <g className="stroke-ink" strokeWidth={3}>
        <path d="M-20 -28 H8 L20 -16 V28 H-20 Z M8 -28 V-16 H20" />
        <path d="M-10 0 H10 M-10 12 H10" />
      </g>
    ),
    mess: [58, -72, -33],
  },
];

const PLUGGED = "M430 205 C450 205 465 205 484 205";
const UNPLUGGED = "M430 205 C482 205 484 250 470 292";

/** Tidy the tools into the browser, pull the plug, and everything still runs. */
function build(tl: gsap.core.Timeline) {
  tl.from(".ut-tool", {
    x: (i: number) => `+=${tools[i].mess[0]}`,
    y: (i: number) => `+=${tools[i].mess[1]}`,
    rotation: (i: number) => tools[i].mess[2],
    duration: 1.5,
    ease: "back.out(1.1)",
    stagger: 0.16,
  }, 0)
    // a small tug, then it comes loose
    .fromTo(".ut-cable", { attr: { d: PLUGGED } }, { attr: { d: UNPLUGGED }, duration: 0.9, ease: "back.out(1.6)" }, 2.7)
    .from(".ut-plug", { x: 484, y: 205, rotation: 0, duration: 0.9, ease: "back.out(1.6)" }, 2.7)
    .from(".ut-cloud", { x: -14, opacity: 1, duration: 0.9 }, 2.7)
    .from(".ut-on", { opacity: 0, duration: 0.35, stagger: 0.12 }, 3.3);
}

export default function UtilityFigure() {
  return (
    <FigurePanel build={build}>
      {/* the internet, not needed */}
      <g className="ut-cloud stroke-ink" strokeWidth={3} opacity={0.35}>
        <path d="M534 232 C508 232 506 198 530 196 C528 166 566 158 576 182 C598 172 616 190 606 208 C624 214 618 232 602 232 Z" />
      </g>

      <path className="ut-cable stroke-accent" d={UNPLUGGED} strokeWidth={4} />
      <g className="ut-plug" transform="translate(470 292) rotate(105)">
        <path d="M20 -6 H31 M20 6 H31" className="stroke-ink" strokeWidth={3.5} />
        <rect x={0} y={-12} width={20} height={24} rx={4} className="fill-accent" />
      </g>

      {/* the browser */}
      <rect x={40} y={58} width={390} height={284} rx={8} className="fill-bg stroke-ink" strokeWidth={2.5} />
      <path d="M40 92 H430" className="stroke-ink" strokeWidth={2.5} />
      {[60, 78, 96].map((x) => (
        <circle key={x} cx={x} cy={75} r={5} className="stroke-ink" strokeWidth={2} />
      ))}
      <rect x={120} y={67} width={292} height={16} rx={8} className="fill-surface stroke-line" />

      {tools.map((tool, i) => (
        <g
          key={i}
          className="ut-tool"
          transform={`translate(${58 + (i % 3) * 124 + TILE_W / 2} ${109 + Math.floor(i / 3) * 115 + TILE_H / 2})`}
        >
          <rect x={-TILE_W / 2} y={-TILE_H / 2} width={TILE_W} height={TILE_H} rx={5} className="fill-surface stroke-ink" strokeWidth={2} />
          {tool.icon}
          <circle cx={TILE_W / 2 - 13} cy={-TILE_H / 2 + 13} r={5} className="ut-on fill-accent" />
        </g>
      ))}
    </FigurePanel>
  );
}
