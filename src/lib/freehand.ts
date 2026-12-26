/**
 * Turns a few guide points into a line that looks finger-drawn: a smooth curve
 * through the points plus a slow, uneven tremble. Width stays constant, as it
 * does in doodly. Plain arithmetic only, so server and browser agree.
 */
export type Point = [number, number];

const STEP = 5; // px between samples
const TREMBLE = 1.5; // px
const WAVELENGTH = 4; // samples per wobble

function randomFrom(seed: number) {
  let state = (seed * 7919 + 17) % 2147483647;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

function curve(points: Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const steps = Math.max(2, Math.round(Math.sqrt(dx * dx + dy * dy) / STEP));
    const at = (axis: 0 | 1, t: number) =>
      0.5 *
      (2 * p1[axis] +
        (p2[axis] - p0[axis]) * t +
        (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t +
        (3 * p1[axis] - p0[axis] - 3 * p2[axis] + p3[axis]) * t * t * t);
    for (let s = 0; s < steps; s++) out.push([at(0, s / steps), at(1, s / steps)]);
  }
  out.push(points[points.length - 1]);
  return out;
}

export function freehand(points: Point[], seed: number): string {
  const random = randomFrom(seed);
  const line = curve(points);
  const knots = Array.from(
    { length: Math.ceil(line.length / WAVELENGTH) + 2 },
    (): Point => [(random() - 0.5) * 2 * TREMBLE, (random() - 0.5) * 2 * TREMBLE]
  );
  return line
    .map(([x, y], i) => {
      const k = Math.floor(i / WAVELENGTH);
      const t = (i % WAVELENGTH) / WAVELENGTH;
      const ease = t * t * (3 - 2 * t);
      const wx = knots[k][0] + (knots[k + 1][0] - knots[k][0]) * ease;
      const wy = knots[k][1] + (knots[k + 1][1] - knots[k][1]) * ease;
      return `${i ? "L" : "M"}${(x + wx).toFixed(1)} ${(y + wy).toFixed(1)}`;
    })
    .join(" ");
}
