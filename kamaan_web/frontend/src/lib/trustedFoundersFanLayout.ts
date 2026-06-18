import type { CSSProperties } from 'react';

export type FanCardLayout = {
  x: number;
  y: number;
  r: number;
  z: number;
};

/** Desktop fan offsets per visible card count (index order left → right). */
const DESKTOP_FAN: Record<number, FanCardLayout[]> = {
  1: [{ x: 0, y: 0, r: 0, z: 3 }],
  2: [
    { x: -126, y: 10, r: -4, z: 1 },
    { x: 126, y: 10, r: 4, z: 1 },
  ],
  3: [
    { x: -154, y: 10, r: -5, z: 1 },
    { x: 0, y: 0, r: 0, z: 3 },
    { x: 154, y: 10, r: 5, z: 1 },
  ],
  4: [
    { x: -210, y: 12, r: -5, z: 1 },
    { x: -70, y: 6, r: -2, z: 2 },
    { x: 70, y: 6, r: 2, z: 2 },
    { x: 210, y: 12, r: 5, z: 1 },
  ],
  5: [
    { x: -280, y: 14, r: -5, z: 1 },
    { x: -140, y: 8, r: -2, z: 2 },
    { x: 0, y: 0, r: 0, z: 3 },
    { x: 140, y: 8, r: 2, z: 2 },
    { x: 280, y: 14, r: 5, z: 1 },
  ],
};

export function fanCardStyle(index: number, total: number): CSSProperties {
  const layouts = DESKTOP_FAN[Math.min(Math.max(total, 1), 5)] ?? DESKTOP_FAN[5];
  const layout = layouts[Math.min(index, layouts.length - 1)] ?? layouts[0];
  return {
    ['--fan-x' as string]: `${layout.x}px`,
    ['--fan-y' as string]: `${layout.y}px`,
    ['--fan-r' as string]: `${layout.r}deg`,
    zIndex: layout.z,
  };
}
