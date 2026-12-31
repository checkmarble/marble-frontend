export type TurnFrame = readonly [progress: number, turn: number, tilt: number];

export interface CompanionMove {
  duration: number;
  /** Skipped while the companion looks at the pointer: both would fight over the pose. */
  turn?: readonly TurnFrame[];
  body?: Keyframe[];
  gaze?: Keyframe[];
  happyEyes?: boolean;
  blinkAt?: number;
}

function frame(transform: string, offset?: number): Keyframe {
  return offset === undefined ? { transform } : { transform, offset };
}

function lookAt(x: number, y: number, offset?: number): Keyframe {
  return frame(`translate(${x}px, ${y}px)`, offset);
}

export const COMPANION_MOVES: Record<string, CompanionMove> = {
  spin: {
    duration: 1100,
    turn: [
      [0, 0, 0],
      [0.2, -28, 0],
      [0.8, 382, 0],
      [1, 360, 0],
    ],
    body: [frame('scale(1)'), frame('scale(.93)', 0.2), frame('scale(1.05)', 0.8), frame('scale(1)')],
  },
  flip: {
    duration: 1000,
    turn: [
      [0, 0, 0],
      [0.14, 0, -14],
      [0.82, 0, 360],
      [1, 0, 360],
    ],
    body: [
      frame('translateY(0) scale(1, 1)'),
      frame('translateY(5px) scale(1.1, .88)', 0.14),
      frame('translateY(-18px) scale(.96, 1.05)', 0.5),
      frame('translateY(0) scale(1, 1)', 0.82),
      frame('translateY(3px) scale(1.07, .92)', 0.9),
      frame('translateY(0) scale(1, 1)'),
    ],
  },
  lookUp: {
    duration: 2000,
    turn: [
      [0, 0, 0],
      [0.15, 0, 20],
      [0.4, 12, 18],
      [0.65, -12, 18],
      [0.82, 0, 20],
      [1, 0, 0],
    ],
    gaze: [
      lookAt(0, 0),
      lookAt(0, -2.4, 0.15),
      lookAt(2.4, -2.4, 0.4),
      lookAt(-2.4, -2.4, 0.65),
      lookAt(0, -2.4, 0.82),
      lookAt(0, 0),
    ],
  },
  lookAround: {
    duration: 1900,
    turn: [
      [0, 0, 0],
      [0.16, -34, 0],
      [0.4, -34, 0],
      [0.6, 34, 0],
      [0.82, 34, 0],
      [1, 0, 0],
    ],
    gaze: [
      lookAt(0, 0),
      lookAt(-2.6, 0, 0.12),
      lookAt(-2.6, 0, 0.4),
      lookAt(2.6, 0, 0.55),
      lookAt(2.6, 0, 0.82),
      lookAt(0, 0),
    ],
  },
  nod: {
    duration: 950,
    turn: [
      [0, 0, 0],
      [0.18, 0, -16],
      [0.4, 0, 8],
      [0.6, 0, -14],
      [0.8, 0, 6],
      [1, 0, 0],
    ],
  },
  wiggle: {
    duration: 850,
    turn: [
      [0, 0, 0],
      [0.14, -16, 0],
      [0.3, 16, 0],
      [0.46, -14, 0],
      [0.62, 12, 0],
      [0.8, -6, 0],
      [1, 0, 0],
    ],
  },
  giggle: {
    duration: 950,
    happyEyes: true,
    body: [
      frame('translateY(0) rotate(0deg)'),
      frame('translateY(-4px) rotate(-7deg)', 0.15),
      frame('translateY(0) rotate(6deg)', 0.3),
      frame('translateY(-4px) rotate(-6deg)', 0.45),
      frame('translateY(0) rotate(5deg)', 0.6),
      frame('translateY(-2px) rotate(-3deg)', 0.78),
      frame('translateY(0) rotate(0deg)'),
    ],
  },
  hop: {
    duration: 850,
    body: [
      frame('translateY(0) scale(1, 1)'),
      frame('translateY(5px) scale(1.1, .88)', 0.14),
      frame('translateY(-15px) scale(.93, 1.09)', 0.42),
      frame('translateY(0) scale(1, 1)', 0.64),
      frame('translateY(4px) scale(1.08, .9)', 0.74),
      frame('translateY(-3px) scale(.98, 1.03)', 0.88),
      frame('translateY(0) scale(1, 1)'),
    ],
  },
  tilt: {
    duration: 1500,
    blinkAt: 550,
    body: [frame('rotate(0deg)'), frame('rotate(-13deg)', 0.2), frame('rotate(-13deg)', 0.72), frame('rotate(0deg)')],
  },
};
