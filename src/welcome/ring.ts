const SQUARENESS = 2.5;

const SEGMENTS = 120;

const DIGITS = 5;

const FULL_TURN = 360;

interface RingPoint {
  readonly x: number;
  readonly z: number;
  readonly angle: number;
  readonly distance: number;
}

export interface RingMotion {
  readonly keyframes: Keyframe[];
  readonly length: number;
}

export function ringMotion(): RingMotion {
  const points = ringPoints();
  const length = points.at(-1)?.distance ?? 0;
  const keyframes = points.map(({ x, z, angle, distance }) => ({
    offset: Math.min(distance / length, 1),
    transform:
      `translate3d(calc(var(--shot-ring) * ${x.toFixed(DIGITS)}), 0, ` +
      `calc(var(--shot-ring) * ${(z - 1).toFixed(DIGITS)})) rotateY(${angle.toFixed(DIGITS)}deg)`,
  }));
  return { keyframes, length };
}

function ringPoints(): RingPoint[] {
  const points: RingPoint[] = [];
  let distance = 0;
  for (let index = 0; index <= SEGMENTS; index += 1) {
    const turn = (index / SEGMENTS) * 2 * Math.PI;
    const x = signedPower(-Math.sin(turn), 2 / SQUARENESS);
    const z = signedPower(Math.cos(turn), 2 / SQUARENESS);
    const previous = points.at(-1);
    if (previous) distance += Math.hypot(x - previous.x, z - previous.z);
    points.push({ x, z, angle: facing(x, z, index), distance });
  }
  return points;
}

function facing(x: number, z: number, index: number): number {
  if (index === 0) return 0;
  const power = SQUARENESS - 1;
  const angle =
    (Math.atan2(signedPower(x, power), signedPower(z, power)) / (2 * Math.PI)) * FULL_TURN;
  return index * 2 >= SEGMENTS && angle >= 0 ? angle - FULL_TURN : angle;
}

function signedPower(value: number, power: number): number {
  return Math.sign(value) * Math.abs(value) ** power;
}
