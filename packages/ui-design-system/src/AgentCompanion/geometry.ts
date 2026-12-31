type Vec3 = readonly [number, number, number];
type Point = readonly [number, number];

export const VIEW_SIZE = 80;
const CENTER = VIEW_SIZE / 2;
/** Half the side of the cube: less than half the viewBox so a turned cube still fits in it. */
const HALF = 34;

const DEG = Math.PI / 180;

type Side = 'front' | 'back' | 'right' | 'left' | 'top' | 'bottom';

interface Face {
  side: Side;
  normal: Vec3;
  right: Vec3;
  down: Vec3;
}

const FACES: readonly Face[] = [
  { side: 'front', normal: [0, 0, 1], right: [1, 0, 0], down: [0, 1, 0] },
  { side: 'back', normal: [0, 0, -1], right: [-1, 0, 0], down: [0, 1, 0] },
  { side: 'right', normal: [1, 0, 0], right: [0, 0, -1], down: [0, 1, 0] },
  { side: 'left', normal: [-1, 0, 0], right: [0, 0, 1], down: [0, 1, 0] },
  { side: 'top', normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, 1] },
  { side: 'bottom', normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, -1] },
];
const QUAD: readonly Point[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

const LIGHT = normalize([-0.25, -0.6, 0.75]);
const SHADOW_COLOR: Vec3 = [0x2c, 0x22, 0xa6];
const BRAND_COLOR: Vec3 = [0x5a, 0x50, 0xfa];
const HIGHLIGHT_COLOR: Vec3 = [0xa6, 0xa1, 0xff];
const BRAND_LIGHT = 0.55;

function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

/** Turns around the vertical axis first, then tilts. x is right, y is down, z is towards the viewer. */
function rotate([x, y, z]: Vec3, turn: number, tilt: number): Vec3 {
  const cosTurn = Math.cos(turn);
  const sinTurn = Math.sin(turn);
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);
  const turnedX = x * cosTurn + z * sinTurn;
  const turnedZ = -x * sinTurn + z * cosTurn;
  return [turnedX, y * cosTilt - turnedZ * sinTilt, y * sinTilt + turnedZ * cosTilt];
}

function shade(light: number): string {
  const inShadow = light < BRAND_LIGHT;
  const from = inShadow ? SHADOW_COLOR : BRAND_COLOR;
  const to = inShadow ? BRAND_COLOR : HIGHLIGHT_COLOR;
  const amount = inShadow ? light / BRAND_LIGHT : (light - BRAND_LIGHT) / (1 - BRAND_LIGHT);
  const mix = (channel: 0 | 1 | 2) => Math.round(from[channel] + (to[channel] - from[channel]) * amount);
  return `rgb(${mix(0)},${mix(1)},${mix(2)})`;
}

function cross(origin: Point, a: Point, b: Point): number {
  return (a[0] - origin[0]) * (b[1] - origin[1]) - (a[1] - origin[1]) * (b[0] - origin[0]);
}

function halfHull(points: readonly Point[]): Point[] {
  const chain: Point[] = [];
  for (const point of points) {
    while (chain.length >= 2) {
      const last = chain[chain.length - 1];
      const previous = chain[chain.length - 2];
      if (!last || !previous || cross(previous, last, point) > 0) break;
      chain.pop();
    }
    chain.push(point);
  }
  return chain.slice(0, -1);
}

function convexHull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return [...halfHull(sorted), ...halfHull(sorted.reverse())];
}

function toPoints(points: readonly Point[]): string {
  return points.map(([x, y]) => `${(CENTER + x).toFixed(2)},${(CENTER + y).toFixed(2)}`).join(' ');
}

function artworkTransform(normal: Vec3, right: Vec3, down: Vec3): string {
  const scale = (2 * HALF) / VIEW_SIZE;
  const a = right[0] * scale;
  const b = right[1] * scale;
  const c = down[0] * scale;
  const d = down[1] * scale;
  const e = CENTER + normal[0] * HALF - CENTER * (a + c);
  const f = CENTER + normal[1] * HALF - CENTER * (b + d);
  return `matrix(${[a, b, c, d, e, f].map((value) => value.toFixed(4)).join(' ')})`;
}

interface CubeFace {
  side: Side;
  points: string;
  fill: string;
  visible: boolean;
}

interface CubeFrame {
  /** Outline of the cube's core: stroked with `2 × radius` and round joins, it is the rounded cube's silhouette. */
  outline: string;
  radius: number;
  blur: number;
  rim: string;
  faces: CubeFace[];
  front: string | null;
  back: string | null;
}

export function projectCube(turn: number, tilt: number, softness: number): CubeFrame {
  const turnRad = turn * DEG;
  const tiltRad = tilt * DEG;
  // A ball has no core left to outline, so stop just short of it.
  const radius = Math.min(Math.max(softness, 0), 0.98) * HALF;
  const core = HALF - radius;

  const corners: Point[] = [];
  for (const x of [-core, core]) {
    for (const y of [-core, core]) {
      for (const z of [-core, core]) {
        const [px, py] = rotate([x, y, z], turnRad, tiltRad);
        corners.push([px, py]);
      }
    }
  }

  let front: string | null = null;
  let back: string | null = null;
  const faces = FACES.map((face): CubeFace => {
    const normal = rotate(face.normal, turnRad, tiltRad);
    const right = rotate(face.right, turnRad, tiltRad);
    const down = rotate(face.down, turnRad, tiltRad);
    // Artwork seen almost edge-on is a smear: drop it a little before the face itself goes.
    if (normal[2] > 0.03) {
      if (face.side === 'front') front = artworkTransform(normal, right, down);
      if (face.side === 'back') back = artworkTransform(normal, right, down);
    }
    const light = normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2];
    return {
      side: face.side,
      points: toPoints(
        QUAD.map(([u, v]) => [
          (normal[0] + u * right[0] + v * down[0]) * HALF,
          (normal[1] + u * right[1] + v * down[1]) * HALF,
        ]),
      ),
      fill: shade(Math.max(0, light)),
      visible: normal[2] > 0.001,
    };
  });

  return {
    outline: toPoints(convexHull(corners)),
    radius,
    blur: Math.max(1.5, radius * 0.22),
    rim: shade(0.3),
    faces,
    front,
    back,
  };
}
