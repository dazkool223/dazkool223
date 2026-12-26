import FigurePanel from "./FigurePanel";

const COLS = 15;
const ROWS = 7; // 15 x 7 = 105, one dot per finding

// integer hash, so server and browser agree on the wobble
const wobble = (n: number) => ((n * 73 + 41) % 13) - 6;

const dots = Array.from({ length: COLS * ROWS }, (_, i) => ({
  x: 152 + (i % COLS) * 32 + wobble(i),
  y: 74 + Math.floor(i / COLS) * 42 + wobble(i * 7 + 3),
}));

const at = (row: number, col: number) => row * COLS + col;

const TARGET = at(2, 12);
const REACHABLE = new Set([TARGET, at(5, 9), at(1, 5)]);
const UNKNOWN = new Set([at(0, 9), at(4, 13), at(6, 4), at(5, 1)]);
const CALLS = [at(3, 0), at(4, 3), at(3, 6), at(3, 9), TARGET];

const path = [{ x: 58, y: 200 }, ...CALLS.map((i) => dots[i])]
  .map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`)
  .join(" ");

function build(tl: gsap.core.Timeline) {
  tl.from(".pm-noise", {
    opacity: 0.85,
    duration: 0.8,
    stagger: { each: 0.008, from: "random" },
  }, 0.4)
    .from(".pm-path", { strokeDashoffset: 1, duration: 1.5, ease: "power1.inOut" }, 0.9)
    .from(".pm-ring", { scale: 0, opacity: 0, transformOrigin: "50% 50%", duration: 0.6, ease: "back.out(2.5)" }, 2.3)
    .from(".pm-hot", { scale: 0.4, opacity: 0, transformOrigin: "50% 50%", duration: 0.4, stagger: 0.12 }, 2.3)
    .from(".pm-unknown", { opacity: 0, y: 8, duration: 0.5, stagger: 0.12 }, 2.8);
}

export default function PatchmeFigure() {
  return (
    <FigurePanel build={build}>
      <path
        className="pm-path stroke-accent"
        d={path}
        pathLength={1}
        strokeDasharray="1 2"
        strokeWidth={2.5}
        strokeLinecap="butt"
      />
      <circle cx={58} cy={200} r={8} className="fill-bg stroke-accent" strokeWidth={2.5} />
      <text x={24} y={236} className="fill-ink font-mono" fontSize={18}>
        request
      </text>

      {dots.map((d, i) => {
        if (UNKNOWN.has(i)) {
          return (
            <text
              key={i}
              x={d.x}
              y={d.y + 9}
              textAnchor="middle"
              className="pm-unknown fill-ink font-mono"
              fontSize={26}
            >
              ?
            </text>
          );
        }
        return REACHABLE.has(i) ? (
          <circle key={i} cx={d.x} cy={d.y} r={9} className="pm-hot fill-accent" />
        ) : (
          <circle key={i} cx={d.x} cy={d.y} r={5} opacity={0.24} className="pm-noise fill-ink" />
        );
      })}
      <circle
        cx={dots[TARGET].x}
        cy={dots[TARGET].y}
        r={20}
        className="pm-ring stroke-accent"
        strokeWidth={2}
      />
    </FigurePanel>
  );
}
