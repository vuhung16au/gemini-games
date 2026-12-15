export const LOGICAL_WIDTH = 960;
export const LOGICAL_HEIGHT = 320;
export const GROUND_Y = 272;
export const PIXEL_SCALE = 2;

export const DINO_X = 52;
export const DINO_STANDING_WIDTH = 40;
export const DINO_STANDING_HEIGHT = 44;
export const DINO_DUCK_WIDTH = 52;
export const DINO_DUCK_HEIGHT = 26;

export const GRAVITY = 1850;
export const FAST_FALL_GRAVITY = 3600;
export const JUMP_VELOCITY = -620;
export const DOUBLE_JUMP_VELOCITY = -580;
export const MAX_JUMPS = 2;
export const DOUBLE_JUMP_OBSTACLE_MIN_HEIGHT = 100;
export const BASE_SPEED = 290;
export const TUTORIAL_SPEED = 220;
export const MAX_SPEED = 660;
export const SPEED_INCREMENT = 5.8;
export const RESTART_COOLDOWN_MS = 350;

export function formatHexScore(value: number): string {
  const clamped = Math.max(0, Math.floor(value));
  return `0x${clamped.toString(16).toUpperCase().padStart(5, '0')}`;
}

export const HSC_FORMULAS = [
  'e^(iπ) + 1 = 0',
  '∫ eˣ dx = eˣ + C',
  'sin²θ + cos²θ = 1',
  'z = r cis θ',
  'lim x→∞ (1 + 1/x)ˣ = e',
  'd/dx [ln x] = 1/x',
  'Q.E.D.',
];

export const CRASH_QUIPS = [
  'Watch out for that misplaced negative sign!',
  'Forgot the + C!',
  'Careful — almost divided by zero!',
  'Check your boundary conditions!',
];
