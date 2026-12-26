import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * A full-size violin, modelled in code. One unit is 100 mm: x runs across
 * the body, y along it (scroll up), and z out of the front.
 */

const BODY_TOP = 1.77;
const RIB = 0.15; // half the rib height
const PLATE = 0.04; // thickness of a plate at its edge
const FACE = RIB + PLATE;
const ARCH = 0.15;
const CURVE = 0.42; // radius shared by fingerboard, bridge and tailpiece

const BRIDGE_Y = -0.18;
const NUT_Y = 3.07;
const BOARD_END_Y = 0.37;
const BRIDGE_Z = 0.67;
const NUT_Z = 0.33;

export const VIOLIN_BOTTOM = -1.86;
export const VIOLIN_TOP = 4.2;

const { lerp, smoothstep } = THREE.MathUtils;

/** Height lost at `x` on a surface curved like the fingerboard. */
const sag = (x: number) => (x * x) / (2 * CURVE);

/** Right half of the outline, bottom to top: [control, control, end]. */
const HALF: [number, number][][] = [
  [[0.55, -1.78], [1.035, -1.5], [1.035, -1.02]],
  [[1.035, -0.72], [0.78, -0.62], [0.86, -0.4]],
  [[0.66, -0.44], [0.56, -0.24], [0.56, 0.02]],
  [[0.56, 0.3], [0.62, 0.5], [0.78, 0.5]],
  [[0.72, 0.66], [0.835, 0.78], [0.835, 1.02]],
  [[0.835, 1.45], [0.45, BODY_TOP], [0, BODY_TOP]],
];

function outlinePoints() {
  const right: THREE.Vector2[] = [];
  let from = new THREE.Vector2(0, -1.78);
  for (const [a, b, end] of HALF) {
    const to = new THREE.Vector2(...end);
    const curve = new THREE.CubicBezierCurve(
      from,
      new THREE.Vector2(...a),
      new THREE.Vector2(...b),
      to
    );
    right.push(...curve.getPoints(20).slice(0, -1));
    from = to;
  }
  const left = right
    .slice(1)
    .reverse()
    .map((p) => new THREE.Vector2(-p.x, p.y));
  return [...right, new THREE.Vector2(0, BODY_TOP), ...left];
}

/**
 * How far the arch stands above the plate's edge at (x, y). It rises with
 * the distance from the outline and levels off before the waist's midline,
 * so there is no crease where the two sides meet.
 */
function archAt(outline: THREE.Vector2[], x: number, y: number) {
  let nearest = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const along = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy);
    const t = Math.min(1, Math.max(0, along));
    nearest = Math.min(
      nearest,
      (x - a.x - dx * t) ** 2 + (y - a.y - dy * t) ** 2
    );
  }
  const rise = smoothstep(Math.sqrt(nearest), 0, 0.54);
  return ARCH * rise * (0.7 + 0.3 * Math.cos(y * 0.8));
}

/** Arched plate, made of shrinking copies of the outline. */
function archedPlate(outline: THREE.Vector2[]) {
  const RINGS = 28;
  const n = outline.length;
  const pos: number[] = [0, 0, FACE + archAt(outline, 0, 0)];
  const index: number[] = [];
  for (let r = 1; r <= RINGS; r++) {
    const t = r / RINGS;
    for (const p of outline) {
      const x = p.x * t;
      const y = p.y * t;
      pos.push(x, y, FACE + archAt(outline, x, y));
    }
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    index.push(0, 1 + i, 1 + j);
    for (let r = 0; r < RINGS - 1; r++) {
      const a = 1 + r * n;
      const b = a + n;
      index.push(a + i, b + i, b + j, a + i, b + j, a + j);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** Height of the front at (x, y), so details can sit on the arch. */
const surfaceZ = (outline: THREE.Vector2[], x: number, y: number) =>
  FACE + archAt(outline, x, y);

/** Skin a series of matching closed cross-sections, and cap both ends. */
function loft(sections: THREE.Vector3[][]) {
  const n = sections[0].length;
  const pos = sections.flat().flatMap((p) => [p.x, p.y, p.z]);
  const index: number[] = [];
  for (let s = 0; s < sections.length - 1; s++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = s * n;
      const b = a + n;
      index.push(a + i, b + i, b + j, a + i, b + j, a + j);
    }
  }
  for (const [s, flip] of [
    [0, false],
    [sections.length - 1, true],
  ] as const) {
    const centre = pos.length / 3;
    const c = sections[s]
      .reduce((sum, p) => sum.add(p), new THREE.Vector3())
      .divideScalar(n);
    pos.push(c.x, c.y, c.z);
    for (let i = 0; i < n; i++) {
      const a = s * n + i;
      const b = s * n + ((i + 1) % n);
      index.push(centre, flip ? b : a, flip ? a : b);
    }
  }
  // sections may wind either way: a negative volume means inside out
  let volume = 0;
  const [p, q, r] = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < index.length; i += 3) {
    p.fromArray(pos, index[i] * 3);
    q.fromArray(pos, index[i + 1] * 3);
    r.fromArray(pos, index[i + 2] * 3);
    volume += p.dot(q.cross(r));
  }
  if (volume < 0) index.reverse();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  const creased = toCreasedNormals(geo, 0.6);
  if (creased !== geo) geo.dispose();
  return creased;
}

/** Cross-section with a curved top and flat underside. */
function boardSection(y: number, width: number, top: number, thick: number) {
  const half = width / 2;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const x = lerp(-half, half, i / 10);
    pts.push(new THREE.Vector3(x, y, top - sag(x)));
  }
  const under = top - sag(half) - thick;
  pts.push(new THREE.Vector3(half, y, under), new THREE.Vector3(-half, y, under));
  return pts;
}

const boardTop = (y: number) =>
  lerp(0.31, 0.56, (NUT_Y - y) / (NUT_Y - BOARD_END_Y));

function neckGeometry() {
  const sections: THREE.Vector3[][] = [];
  for (let s = 0; s <= 20; s++) {
    const y = lerp(BODY_TOP - 0.07, NUT_Y + 0.03, s / 20);
    const top = boardTop(y) - 0.06;
    // the heel reaches down to the back plate, then sweeps up into the neck
    const heel = 1 - smoothstep(y, BODY_TOP, BODY_TOP + 0.32);
    const bottom = lerp(lerp(0.12, 0.07, s / 20), -FACE, heel);
    const half = lerp(0.17, 0.12, s / 20);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      pts.push(
        new THREE.Vector3(
          -Math.cos(a) * half,
          y,
          top - Math.sin(a) * (top - bottom)
        )
      );
    }
    sections.push(pts.reverse());
  }
  return loft(sections);
}

function boxSection(y: number, z: number, w: number, d: number) {
  return [
    new THREE.Vector3(-w / 2, y, z + d / 2),
    new THREE.Vector3(w / 2, y, z + d / 2),
    new THREE.Vector3(w / 2, y, z - d / 2),
    new THREE.Vector3(-w / 2, y, z - d / 2),
  ];
}

const pegboxZ = (y: number) => lerp(0.17, -0.05, (y - NUT_Y) / 0.7);

/** The volute: a band that curls over the top towards the front. */
function scrollPath(t: number) {
  const turn = lerp(-Math.PI / 3, Math.PI * 3.3, t);
  const r = lerp(0.22, 0.045, Math.pow(t, 0.8));
  return {
    y: 3.95 + r * Math.sin(turn),
    z: 0.06 - r * Math.cos(turn),
    dy: Math.sin(turn),
    dz: -Math.cos(turn),
    half: lerp(0.08, 0.17, t), // each turn stands further out
    thick: lerp(0.075, 0.028, t),
  };
}

function scrollGeometry() {
  const sections: THREE.Vector3[][] = [];
  for (let s = 0; s <= 90; s++) {
    const { y, z, dy, dz, half, thick } = scrollPath(s / 90);
    const at = (x: number, k: number) =>
      new THREE.Vector3(x, y + dy * k, z + dz * k);
    sections.push([
      at(-half, -thick),
      at(half, -thick),
      at(half, thick),
      at(-half, thick),
    ]);
  }
  return loft(sections);
}

function bridgeGeometry(base: number) {
  const h = BRIDGE_Z - base;
  const s = new THREE.Shape();
  s.moveTo(-0.21, 0);
  s.lineTo(-0.1, 0);
  s.quadraticCurveTo(0, 0.12, 0.1, 0); // arch between the feet
  s.lineTo(0.21, 0);
  s.quadraticCurveTo(0.15, 0.06, 0.17, 0.12);
  s.quadraticCurveTo(0.24, 0.17, 0.21, h - sag(0.21));
  s.quadraticCurveTo(0, h + sag(0.21), -0.21, h - sag(0.21));
  s.quadraticCurveTo(-0.24, 0.17, -0.17, 0.12);
  s.quadraticCurveTo(-0.15, 0.06, -0.21, 0);
  for (const [x, y, r] of [
    [0, 0.17, 0.03],
    [-0.13, 0.15, 0.024],
    [0.13, 0.15, 0.024],
  ]) {
    const hole = new THREE.Path();
    hole.absarc(x, y, r, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.02);
  geo.rotateX(Math.PI / 2); // stand it up on the body
  geo.translate(0, BRIDGE_Y, base);
  return geo;
}

export function buildViolin(accentHex: string, inkHex: string) {
  const violin = new THREE.Group();

  const varnish = new THREE.MeshStandardMaterial({
    color: 0x9c4317,
    roughness: 0.38,
  });
  const maple = new THREE.MeshStandardMaterial({
    color: 0x8a3a15,
    roughness: 0.45,
  });
  const ebony = new THREE.MeshStandardMaterial({
    color: 0x1d1916,
    roughness: 0.32,
  });
  const bare = new THREE.MeshStandardMaterial({
    color: 0xc99a62,
    roughness: 0.65,
  });
  const hollow = new THREE.MeshBasicMaterial({ color: 0x080605 });
  const strings = new THREE.MeshStandardMaterial({
    color: inkHex,
    roughness: 0.3,
    metalness: 0.4,
  });
  const line = new THREE.LineBasicMaterial({ color: accentHex });
  const faintLine = new THREE.LineBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.55,
  });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, mat);
    violin.add(mesh);
    return mesh;
  };

  // --- body: ribs, two overhanging plates, two arches ---
  const outline = outlinePoints();
  const slab = (scale: number, from: number, to: number) => {
    const geo = new THREE.ExtrudeGeometry(
      new THREE.Shape(outline.map((p) => p.clone().multiplyScalar(scale))),
      { depth: to - from, bevelEnabled: false }
    );
    geo.translate(0, 0, from);
    return geo;
  };
  add(slab(0.97, -RIB, RIB), maple);
  add(slab(1, RIB, FACE - 0.002), varnish);
  add(slab(1, -FACE + 0.002, -RIB), varnish);
  const front = archedPlate(outline);
  add(front, varnish);
  // the outline is symmetric, so the back is the front turned around
  add(front.clone().rotateY(Math.PI), varnish);

  // accent linework: the plate edges, and the purfling just inside them
  const loop = (scale: number, side: number, mat: THREE.LineBasicMaterial) =>
    violin.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(
          outline.map((p) => {
            const x = p.x * scale;
            const y = p.y * scale;
            const z = scale < 1 ? surfaceZ(outline, x, y) + 0.006 : FACE;
            return new THREE.Vector3(x, y, side * z);
          })
        ),
        mat
      )
    );
  for (const side of [1, -1]) {
    loop(1.002, side, line);
    loop(0.95, side, faintLine);
  }

  // --- f-holes, laid over the arch ---
  const onFace = (x: number, y: number, lift: number) =>
    new THREE.Vector3(x, y, surfaceZ(outline, x, y) + lift);
  for (const side of [1, -1]) {
    const f = new THREE.CubicBezierCurve(
      new THREE.Vector2(0.5, -0.5),
      new THREE.Vector2(0.62, -0.18),
      new THREE.Vector2(0.18, -0.18),
      new THREE.Vector2(0.27, 0.16)
    );
    const path = new THREE.CatmullRomCurve3(
      f.getPoints(24).map((p) => onFace(side * p.x, p.y, 0))
    );
    add(new THREE.TubeGeometry(path, 48, 0.02, 8), hollow);
    for (const [x, y, r] of [
      [0.46, -0.5, 0.055],
      [0.305, 0.16, 0.042],
    ]) {
      const eye = add(new THREE.SphereGeometry(r, 20, 12), hollow);
      eye.scale.z = 0.4;
      eye.position.copy(onFace(side * x, y, 0));
    }
  }

  // --- neck, fingerboard, nut ---
  add(neckGeometry(), maple);
  add(
    loft([
      boardSection(BOARD_END_Y, 0.42, boardTop(BOARD_END_Y), 0.04),
      boardSection(NUT_Y, 0.24, boardTop(NUT_Y), 0.04),
    ]),
    ebony
  );
  add(
    loft([
      boardSection(NUT_Y, 0.24, NUT_Z, 0.08),
      boardSection(NUT_Y + 0.05, 0.24, NUT_Z - 0.01, 0.08),
    ]),
    bare
  );

  // --- pegbox with its open slot, and the scroll ---
  add(
    loft([
      boxSection(NUT_Y + 0.02, pegboxZ(NUT_Y), 0.24, 0.24),
      boxSection(NUT_Y + 0.7, pegboxZ(NUT_Y + 0.7), 0.16, 0.16),
    ]),
    maple
  );
  add(
    loft([
      boxSection(NUT_Y + 0.08, pegboxZ(NUT_Y + 0.08) + 0.11, 0.14, 0.03),
      boxSection(NUT_Y + 0.62, pegboxZ(NUT_Y + 0.62) + 0.08, 0.09, 0.03),
    ]),
    hollow
  );
  add(scrollGeometry(), maple);
  const eye = scrollPath(1);
  const eyeGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.37, 20);
  eyeGeo.rotateZ(Math.PI / 2);
  eyeGeo.translate(0, eye.y, eye.z);
  add(eyeGeo, maple);
  for (const side of [1, -1]) {
    const edge: THREE.Vector3[] = [];
    for (let i = 0; i <= 90; i++) {
      const p = scrollPath(i / 90);
      edge.push(
        new THREE.Vector3(
          side * (p.half + 0.003),
          p.y + p.dy * p.thick,
          p.z + p.dz * p.thick
        )
      );
    }
    violin.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(edge), faintLine)
    );
  }

  // --- pegs, two a side ---
  const pegs = [
    { side: -1, y: 3.2 },
    { side: -1, y: 3.5 },
    { side: 1, y: 3.62 },
    { side: 1, y: 3.35 },
  ];
  for (const { side, y } of pegs) {
    const z = pegboxZ(y) + 0.02;
    const shaft = new THREE.CylinderGeometry(0.03, 0.022, 0.46, 14);
    shaft.rotateZ((-side * Math.PI) / 2);
    shaft.translate(side * 0.1, y, z);
    add(shaft, ebony);
    const head = add(new THREE.SphereGeometry(0.1, 20, 14), ebony);
    head.scale.set(1.05, 0.8, 0.32);
    head.position.set(side * 0.4, y, z);
  }

  // --- bridge, tailpiece, end button, chin rest ---
  add(bridgeGeometry(surfaceZ(outline, 0.15, BRIDGE_Y) - 0.005), bare);
  add(
    loft([
      boardSection(-1.72, 0.2, 0.32, 0.04),
      boardSection(-1.3, 0.28, 0.42, 0.04),
      boardSection(-0.73, 0.44, 0.53, 0.04),
    ]),
    ebony
  );
  const gut = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.68, 0.27),
    new THREE.Vector3(0, -1.79, 0.22),
    new THREE.Vector3(0, -1.82, 0.02),
  ]);
  add(new THREE.TubeGeometry(gut, 16, 0.025, 8), ebony);
  const button = add(new THREE.SphereGeometry(0.06, 16, 12), ebony);
  button.position.set(0, -1.8, 0);
  const rest = add(new THREE.SphereGeometry(1, 32, 20), ebony);
  rest.scale.set(0.38, 0.27, 0.085);
  rest.position.set(-0.52, -1.36, 0.3);
  rest.rotation.z = -0.35;

  // --- strings: tailpiece, bridge, nut, peg ---
  pegs.forEach(({ y }, i) => {
    const k = i - 1.5;
    const stops = [
      new THREE.Vector3(k * 0.1, -0.78, 0.53 - sag(k * 0.1)),
      new THREE.Vector3(k * 0.11, BRIDGE_Y, BRIDGE_Z - sag(k * 0.11) + 0.004),
      new THREE.Vector3(k * 0.055, NUT_Y + 0.02, NUT_Z - sag(k * 0.055) + 0.004),
      new THREE.Vector3(k * 0.025, y, pegboxZ(y) + 0.06),
    ];
    for (let s = 0; s < stops.length - 1; s++) {
      add(
        new THREE.TubeGeometry(
          new THREE.LineCurve3(stops[s], stops[s + 1]),
          1,
          0.0095 - i * 0.0012, // G is thickest, E thinnest
          6
        ),
        strings
      );
    }
  });

  return {
    violin,
    setColors(accent: string, ink: string) {
      line.color.set(accent);
      faintLine.color.set(accent);
      strings.color.set(ink);
    },
  };
}
