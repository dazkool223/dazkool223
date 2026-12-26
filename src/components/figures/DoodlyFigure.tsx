import FigurePanel from "./FigurePanel";
import { freehand, type Point } from "@/lib/freehand";

// doodly's own crayons. The sheet is paper in every theme.
const BLACK = "#2a211c";
const RED = "#e53935";
const YELLOW = "#f6b91d";
const GREEN = "#43a047";
const BLUE = "#1e88e5";
const BROWN = "#7a5548";
const ORANGE = "#fb7a1e";

type Stroke = { color: string; points: Point[] };
const s = (color: string, ...points: Point[]): Stroke => ({ color, points });

/** Three friends drawing at once. Corners miss and lines overshoot on purpose. */
const friends: Stroke[][] = [
  [
    s(GREEN, [58, 318], [130, 300], [210, 306], [300, 322], [390, 318], [480, 298], [582, 305]),
    // walls, then a roof that doesn't quite sit on them
    s(BLACK, [196, 200], [193, 250], [198, 302], [200, 310], [250, 314], [303, 309], [308, 304], [311, 255], [306, 194]),
    s(RED, [176, 210], [212, 170], [249, 127], [256, 125], [290, 160], [333, 204], [331, 209], [250, 203], [169, 212]),
    s(RED, [204, 198], [222, 171], [227, 199], [243, 147], [247, 197], [263, 143], [267, 199], [281, 164], [289, 199], [303, 183], [317, 203]),
    s(BROWN, [236, 313], [234, 264], [238, 257], [261, 255], [267, 261], [266, 316]),
    s(BROWN, [257, 287], [259, 288], [257, 289]),
    s(BLACK, [282, 230], [280, 252], [283, 257], [299, 255], [302, 250], [300, 234], [296, 230], [277, 234]),
    s(BLACK, [290, 226], [291, 260]),
    s(BLACK, [276, 245], [305, 242]),
    s(BLACK, [295, 160], [293, 134], [296, 130], [309, 129], [313, 133], [312, 180]),
    s(BLUE, [304, 120], [297, 108], [306, 99], [317, 104], [313, 113], [303, 103], [313, 86], [327, 87], [326, 97], [317, 88], [329, 74], [345, 77]),
  ],
  [
    // round and round, the way everyone draws a sun
    s(YELLOW, [513, 90], [485, 99], [478, 124], [493, 148], [522, 151], [541, 129], [535, 100], [509, 87], [484, 95], [475, 119], [488, 144]),
    s(YELLOW, [511, 76], [508, 61]),
    s(YELLOW, [541, 88], [556, 75]),
    s(YELLOW, [554, 121], [573, 116]),
    s(YELLOW, [546, 147], [558, 161]),
    s(YELLOW, [513, 165], [516, 180]),
    s(YELLOW, [480, 156], [468, 167]),
    s(YELLOW, [465, 127], [446, 131]),
    s(YELLOW, [475, 94], [461, 80]),
    // a cat, allegedly
    s(ORANGE, [404, 264], [399, 242], [401, 221], [414, 236], [430, 235], [443, 217], [447, 240], [444, 262], [426, 275], [406, 267], [398, 252]),
    s(ORANGE, [411, 273], [414, 294], [410, 316], [420, 318], [425, 298], [457, 296], [464, 315], [475, 314], [479, 293], [488, 277], [471, 263], [441, 264]),
    s(ORANGE, [485, 274], [502, 263], [499, 245], [511, 233], [522, 243]),
    s(BLACK, [414, 249], [415, 252]),
    s(BLACK, [434, 246], [434, 250]),
    s(BLACK, [417, 259], [421, 264], [426, 258], [432, 264], [438, 257]),
    s(BLACK, [401, 257], [380, 252]),
    s(BLACK, [402, 262], [383, 268]),
    s(BLACK, [446, 255], [467, 247]),
    s(BLACK, [446, 260], [465, 263]),
  ],
  [
    s(BLUE, [119, 220], [106, 228], [106, 245], [121, 251], [133, 241], [129, 226], [113, 219]),
    s(BLUE, [120, 252], [123, 274], [119, 293]),
    s(BLUE, [103, 320], [111, 304], [119, 292], [127, 303], [138, 317]),
    s(BLUE, [147, 240], [122, 267], [96, 278]),
    s(BLUE, [114, 232], [114, 234]),
    s(BLUE, [124, 231], [125, 233]),
    s(BLUE, [112, 240], [119, 245], [126, 239]),
    // hi!
    s(BLUE, [74, 160], [72, 194]),
    s(BLUE, [73, 183], [81, 175], [87, 181], [87, 195]),
    s(BLUE, [98, 179], [97, 195]),
    s(BLUE, [98, 168], [99, 169]),
    s(BLUE, [111, 158], [109, 183]),
    s(BLUE, [108, 194], [109, 195]),
    s(RED, [391, 122], [377, 103], [361, 111], [365, 131], [392, 155], [411, 131], [415, 110], [402, 102], [388, 124]),
  ],
];

const drawings = friends.map((strokes, f) =>
  strokes.map(({ color, points }, i) => ({
    color,
    d: freehand(points, f * 100 + i + 1),
  }))
);

const PEN_LIFT = 26; // px of drawing time spent moving to the next stroke

function build(tl: gsap.core.Timeline, svg: SVGSVGElement) {
  drawings.forEach((_, f) => {
    const pen = svg.querySelector<SVGCircleElement>(`.dd-pen-${f}`);
    const lines = [...svg.querySelectorAll<SVGPathElement>(`.dd-friend-${f} path`)];
    if (!pen) return;

    const lengths = lines.map((line) => line.getTotalLength());
    const total = lengths.reduce((sum, n) => sum + n + PEN_LIFT, 0);
    const start = f * 0.35; // friends don't start together
    const span = 10 - start;

    let travelled = 0;
    lines.forEach((line, i) => {
      const length = lengths[i];
      tl.fromTo(
        line,
        // a hair past 1, so the round cap doesn't leave a dot before its turn
        { strokeDashoffset: 1.02 },
        {
          strokeDashoffset: 0,
          duration: (length / total) * span,
          ease: "sine.inOut",
          onUpdate() {
            const tip = line.getPointAtLength(length * this.ratio);
            pen.setAttribute("cx", String(tip.x));
            pen.setAttribute("cy", String(tip.y));
            pen.setAttribute("fill", drawings[f][i].color);
          },
        },
        start + (travelled / total) * span
      );
      travelled += length + PEN_LIFT;
    });
    tl.fromTo(pen, { opacity: 0 }, { opacity: 0.45, duration: 0.1 }, start)
      .to(pen, { opacity: 0, duration: 0.3 }, 10);
  });
}

export default function DoodlyFigure() {
  return (
    <FigurePanel build={build}>
      <g transform="rotate(-1.2 320 200)">
        <rect x={50} y={52} width={552} height={326} fill="#d9cfba" />
        <rect x={44} y={46} width={552} height={326} fill="#fdfaf2" />
        {Array.from({ length: 14 }, (_, i) => (
          <path
            key={i}
            d={`M${66 + i * 39} 53 c-4 -26 12 -26 8 0`}
            className="stroke-muted"
            strokeWidth={2.5}
          />
        ))}
        {drawings.map((strokes, f) => (
          <g key={f} className={`dd-friend-${f}`} strokeWidth={5}>
            {strokes.map((stroke, i) => (
              <path
                key={i}
                d={stroke.d}
                stroke={stroke.color}
                pathLength={1}
                strokeDasharray="1 2"
              />
            ))}
          </g>
        ))}
        {/* fingertips, only there while someone is drawing */}
        {drawings.map((_, f) => (
          <circle key={f} className={`dd-pen-${f}`} r={11} opacity={0} />
        ))}
      </g>
    </FigurePanel>
  );
}
