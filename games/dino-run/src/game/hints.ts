import { DINO_X, DOUBLE_JUMP_OBSTACLE_MIN_HEIGHT, GROUND_Y } from './constants';
import type { DinoHint, DinoState } from './types';

export function getDinoHint(state: DinoState): DinoHint {
  const nextObs = state.obstacles.find((o) => o.x + o.width > DINO_X);
  if (nextObs) {
    if (nextObs.height >= DOUBLE_JUMP_OBSTACLE_MIN_HEIGHT) {
      return {
        title: 'Double Jump Tall Math Towers',
        message:
          'Press Space twice in mid-air to double jump over tall math obstacles like ∬, πⁿ, |x|, and a²+b²=c²!',
      };
    }
    const isHigh =
      nextObs.kind === 'pterodactyl' ||
      nextObs.kind === 'flyingSign' ||
      nextObs.kind === 'sine_wave';
    if (isHigh && nextObs.y < GROUND_Y - 37) {
      return {
        title: 'Duck Under Flying Hazards',
        message: 'Hold Down Arrow or S to duck underneath mid-air pterodactyls and flying signs!',
      };
    }
    return {
      title: 'Time Your Jump',
      message:
        'Press Space or Up Arrow right before the obstacle reaches you—press again mid-air to double jump, or Down to fast-fall!',
    };
  }

  return {
    title: 'Pro Runner Tip',
    message:
      'Press Space twice to double jump, press F for Fullscreen, and try 404 Math mode for tall math towers!',
  };
}
