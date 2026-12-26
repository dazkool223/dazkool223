import FigurePanel from "./FigurePanel";

const SIZE = 136;
const X = 320 - SIZE;
const Y = 200 - SIZE;

type Edge = -1 | 0 | 1; // slot, flat, tab

/** One piece, traced clockwise. Edges are top, right, bottom, left. */
function piece(x: number, y: number, edges: [Edge, Edge, Edge, Edge]) {
  const corners = [
    [x, y],
    [x + SIZE, y],
    [x + SIZE, y + SIZE],
    [x, y + SIZE],
  ];
  const d = edges.map((edge, i) => {
    const [x0, y0] = corners[i];
    const [x1, y1] = corners[(i + 1) % 4];
    if (edge === 0) return `L${x1} ${y1}`;
    const ux = (x1 - x0) / SIZE;
    const uy = (y1 - y0) / SIZE;
    const neck = SIZE / 2 - 12;
    const a = `${x0 + ux * neck} ${y0 + uy * neck}`;
    const b = `${x1 - ux * neck} ${y1 - uy * neck}`;
    return `L${a} A19 19 0 1 ${edge === 1 ? 1 : 0} ${b} L${x1} ${y1}`;
  });
  return `M${x} ${y} ${d.join(" ")} Z`;
}

const fitted = [
  piece(X, Y, [0, 1, 1, 0]),
  piece(320, Y, [0, 0, -1, -1]),
  piece(X, 200, [-1, -1, 0, 0]),
];
const last = piece(320, 200, [1, 0, 0, 1]);

/** The picture on the puzzle: a sun and two ridges. */
function Picture() {
  return (
    <g strokeWidth={3}>
      <circle cx={382} cy={122} r={26} />
      <path d="M184 268 L236 190 L262 222 L318 134 L356 204 L384 178 L456 262" />
      <path d="M184 316 L250 262 L306 300 L372 244 L456 312" opacity={0.5} />
    </g>
  );
}

function build(tl: gsap.core.Timeline) {
  const loose = ".jg-last";
  const at = { svgOrigin: "388 268" };
  tl.from(".jg-fitted", { opacity: 0.35, duration: 0.6, stagger: 0.1 }, 0)
    .fromTo(loose, { ...at, x: 150, y: 34, rotation: 32 }, { ...at, x: 30, y: 26, rotation: -12, duration: 0.9, ease: "power2.inOut" }, 0.3)
    // no
    .to(loose, { x: 58, y: 40, rotation: -4, duration: 0.3, ease: "power2.out" }, 1.3)
    .to(loose, { x: 22, y: 8, rotation: 16, duration: 0.45, ease: "power2.in" }, 1.8)
    // still no
    .to(loose, { x: 44, y: 28, rotation: 22, duration: 0.3, ease: "power2.out" }, 2.35)
    // good enough
    .to(loose, { x: 12, y: 9, rotation: 7, duration: 0.5, ease: "back.out(2)" }, 2.9);
}

export default function JigsawFigure() {
  return (
    <FigurePanel build={build}>
      <defs>
        {[...fitted, last].map((d, i) => (
          <clipPath key={i} id={`jigsaw-piece-${i}`}>
            <path d={d} />
          </clipPath>
        ))}
      </defs>
      {fitted.map((d, i) => (
        <g key={i} className="jg-fitted">
          <path d={d} className="fill-bg stroke-ink" strokeWidth={2.5} />
          <g clipPath={`url(#jigsaw-piece-${i})`} className="stroke-muted">
            <Picture />
          </g>
        </g>
      ))}
      <g className="jg-last" transform="translate(12 9) rotate(7 388 268)">
        <path d={last} className="fill-accent stroke-ink" strokeWidth={2.5} />
        <g clipPath="url(#jigsaw-piece-3)" className="stroke-bg">
          <Picture />
        </g>
      </g>
    </FigurePanel>
  );
}
