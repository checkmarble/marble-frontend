import { projectCube } from './geometry';
import { COMPANION_MOVES, type CompanionMove, type TurnFrame } from './moves';

export interface CompanionSettings {
  softness: number;
  restTurn: number;
  restTilt: number;
  trackingDistance: number;
}

interface Pose {
  turn: number;
  tilt: number;
}

const MAX_TRACKING_TURN_DEG = 30;
const MAX_TRACKING_TILT_DEG = 22;
const PUPIL_REACH = 3.4;
const SETTLE_MS = 90;

const BLINK: Keyframe[] = [
  { transform: 'scaleY(1)' },
  { transform: 'scaleY(.08)', offset: 0.45 },
  { transform: 'scaleY(1)' },
];
const HIDE_THEN_SHOW: Keyframe[] = [
  { opacity: 1 },
  { opacity: 0, offset: 0.08 },
  { opacity: 0, offset: 0.88 },
  { opacity: 1 },
];
const SHOW_THEN_HIDE: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: 0.08 },
  { opacity: 1, offset: 0.88 },
  { opacity: 0 },
];

const between = (min: number, max: number) => min + Math.random() * (max - min);
const clampUnit = (value: number) => Math.max(-1, Math.min(1, value));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function turnAt(frames: readonly TurnFrame[], progress: number): Pose {
  for (let index = 0; index < frames.length - 1; index++) {
    const from = frames[index];
    const to = frames[index + 1];
    if (!from || !to || progress > to[0]) continue;
    const eased = easeInOut((progress - from[0]) / (to[0] - from[0]));
    return { turn: from[1] + (to[1] - from[1]) * eased, tilt: from[2] + (to[2] - from[2]) * eased };
  }
  return { turn: 0, tilt: 0 };
}

function placeArtwork(element: SVGElement | undefined, transform: string | null) {
  if (!element) return;
  element.setAttribute('display', transform ? 'inline' : 'none');
  if (transform) element.setAttribute('transform', transform);
}

/** Writes to the SVG directly: the pose changes on every frame, too often for React state. */
export function createCompanionController(svg: SVGSVGElement, getSettings: () => CompanionSettings) {
  const parts = (name: string) => Array.from(svg.querySelectorAll<SVGElement>(`[data-part="${name}"]`));
  const outlines = parts('outline');
  const faces = parts('face');
  const [front] = parts('front');
  const [back] = parts('back');
  const [body] = parts('body');
  const [openEyes] = parts('open-eyes');
  const [happyEyes] = parts('happy-eyes');
  const eyes = parts('eye');
  const gazes = parts('gaze');
  const pupils = parts('pupil');

  const reducedMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const settings = getSettings();
  let pose: Pose = { turn: settings.restTurn, tilt: settings.restTilt };
  let moveOffset: Pose = { turn: 0, tilt: 0 };
  let trackedPose: Pose | null = null;
  let turning: { frames: readonly TurnFrame[]; start: number; duration: number; done: () => void } | null = null;

  let frameId: number | null = null;
  let lastFrameAt = 0;
  let working = false;
  let moveLoopRunning = false;
  let lastMove: CompanionMove | null = null;
  let destroyed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const animations = new Set<Animation>();

  function later(run: () => void, ms: number) {
    const id = setTimeout(() => {
      timers.delete(id);
      run();
    }, ms);
    timers.add(id);
    return id;
  }

  function animate(element: SVGElement | undefined, keyframes: Keyframe[], duration: number): Promise<void> {
    // jsdom has no Web Animations.
    if (!element || typeof element.animate !== 'function') return Promise.resolve();
    const animation = element.animate(keyframes, { duration, easing: 'ease-in-out' });
    animations.add(animation);
    const forget = () => {
      animations.delete(animation);
    };
    // A cancelled animation rejects: that is how `destroy` stops it, not an error.
    return animation.finished.then(forget, forget);
  }

  function draw() {
    const cube = projectCube(pose.turn + moveOffset.turn, pose.tilt + moveOffset.tilt, getSettings().softness);
    for (const outline of outlines) outline.setAttribute('points', cube.outline);
    faces.forEach((element, index) => {
      const face = cube.faces[index];
      if (!face) return;
      element.setAttribute('points', face.points);
      element.setAttribute('fill', face.fill);
      element.setAttribute('display', face.visible ? 'inline' : 'none');
    });
    placeArtwork(front, cube.front);
    placeArtwork(back, cube.back);
  }

  function tick(now: number) {
    frameId = null;
    if (turning) {
      const progress = Math.min(1, Math.max(0, (now - turning.start) / turning.duration));
      moveOffset = turnAt(turning.frames, progress);
      if (progress >= 1) {
        // Every turn ends where it started, or a full circle further, which looks the same.
        moveOffset = { turn: 0, tilt: 0 };
        turning.done();
        turning = null;
      }
    }

    const { restTurn, restTilt } = getSettings();
    const goal = trackedPose ?? { turn: restTurn, tilt: restTilt };
    const step = 1 - Math.exp(-Math.max(0, now - lastFrameAt) / SETTLE_MS);
    lastFrameAt = now;
    pose = { turn: pose.turn + (goal.turn - pose.turn) * step, tilt: pose.tilt + (goal.tilt - pose.tilt) * step };
    const settled = Math.abs(goal.turn - pose.turn) < 0.05 && Math.abs(goal.tilt - pose.tilt) < 0.05;
    if (settled) pose = goal;

    draw();
    if (turning || !settled) requestFrame();
  }

  function requestFrame() {
    if (frameId !== null || destroyed) return;
    frameId = requestAnimationFrame(tick);
  }

  function wake() {
    if (frameId === null) lastFrameAt = performance.now();
    requestFrame();
  }

  function turn(frames: readonly TurnFrame[], duration: number): Promise<void> {
    return new Promise((done) => {
      turning = { frames, start: performance.now(), duration, done };
      wake();
    });
  }

  function blink() {
    for (const eye of eyes) void animate(eye, BLINK, 170);
  }

  async function play(move: CompanionMove) {
    const running: Promise<void>[] = [];
    if (move.body) running.push(animate(body, move.body, move.duration));
    if (move.gaze) for (const gaze of gazes) running.push(animate(gaze, move.gaze, move.duration));
    if (move.happyEyes) {
      running.push(animate(openEyes, HIDE_THEN_SHOW, move.duration), animate(happyEyes, SHOW_THEN_HIDE, move.duration));
    }
    if (move.blinkAt !== undefined) later(blink, move.blinkAt);
    if (move.turn) running.push(turn(move.turn, move.duration));
    await Promise.all(running);
  }

  function queueMove() {
    moveLoopRunning = true;
    later(
      () => {
        const candidates = Object.values(COMPANION_MOVES).filter(
          (move) => move !== lastMove && !(trackedPose && move.turn),
        );
        const move = candidates[Math.floor(Math.random() * candidates.length)];
        if (!working || !move) {
          moveLoopRunning = false;
          return;
        }
        lastMove = move;
        void play(move).then(() => {
          if (working && !destroyed) queueMove();
          else moveLoopRunning = false;
        });
      },
      between(500, 1500),
    );
  }

  function queueBlink() {
    later(
      () => {
        blink();
        if (Math.random() < 0.2) later(blink, 260);
        queueBlink();
      },
      between(2200, 5500),
    );
  }

  function lookAway() {
    if (!trackedPose) return;
    trackedPose = null;
    for (const pupil of pupils) {
      pupil.style.transition = 'transform 450ms ease-out';
      pupil.style.transform = '';
    }
    wake();
  }

  function onPointerMove(event: PointerEvent) {
    const reach = getSettings().trackingDistance;
    const box = svg.getBoundingClientRect();
    const near =
      event.clientX >= box.left - reach &&
      event.clientX <= box.right + reach &&
      event.clientY >= box.top - reach &&
      event.clientY <= box.bottom + reach;
    if (!near) {
      lookAway();
      return;
    }

    trackedPose = {
      turn: clampUnit((event.clientX - (box.left + box.width / 2)) / (box.width / 2 + reach)) * MAX_TRACKING_TURN_DEG,
      tilt: clampUnit(-(event.clientY - (box.top + box.height / 2)) / (box.height / 2 + reach)) * MAX_TRACKING_TILT_DEG,
    };
    pupils.forEach((pupil, index) => {
      const eye = eyes[index]?.getBoundingClientRect();
      if (!eye) return;
      const dx = event.clientX - (eye.left + eye.width / 2);
      const dy = event.clientY - (eye.top + eye.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const travel = PUPIL_REACH * Math.min(1, distance / 50);
      pupil.style.transition = 'transform 90ms ease-out';
      pupil.style.transform = `translate(${((dx / distance) * travel).toFixed(2)}px, ${((dy / distance) * travel).toFixed(2)}px)`;
    });
    wake();
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', lookAway);
  if (!reducedMotion) queueBlink();

  return {
    setWorking(next: boolean) {
      working = next;
      if (working && !moveLoopRunning && !reducedMotion) queueMove();
    },
    refresh() {
      draw();
      wake();
    },
    destroy() {
      destroyed = true;
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', lookAway);
      if (frameId !== null) cancelAnimationFrame(frameId);
      for (const id of timers) clearTimeout(id);
      for (const animation of animations) animation.cancel();
      turning?.done();
    },
  };
}
