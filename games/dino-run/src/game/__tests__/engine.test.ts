import { describe, expect, it } from 'vitest';
import { DINO_X, GROUND_Y, RESTART_COOLDOWN_MS } from '../constants';
import {
  createDinoState,
  setDucking,
  startDinoRun,
  stepDino,
  triggerJump,
} from '../engine';
import { getDinoHint } from '../hints';
import { loadDinoSave, saveDinoData } from '../storage';
import { getTutorialProgress } from '../tutorial';

describe('Dino Run Engine', () => {
  it('starts on first jump, accelerates, and toggles Classic Day/Night every 700 pts', () => {
    let state = createDinoState({ theme: 'classic' });
    expect(state.status).toBe('idle');

    state = triggerJump(state, 1000);
    expect(state.status).toBe('running');
    expect(state.dinoVy).toBeLessThan(0);

    // Simulate until grounded
    for (let i = 0; i < 40; i++) {
      state = stepDino(state, 0.03, 1000 + i * 30, () => 0.5);
    }
    expect(state.isGrounded).toBe(true);
    expect(state.score).toBeGreaterThan(0);

    // Verify night mode activates at score >= 700
    state.score = 705;
    state = stepDino(state, 0.016, 3000, () => 0.5);
    expect(state.isNight).toBe(true);
  });

  it('supports ducking / fast-fall and detects obstacle collisions with restart cooldown', () => {
    let state = startDinoRun(createDinoState({ theme: 'math404' }));
    state = setDucking(state, true);
    expect(state.isDucking).toBe(true);
    expect(state.hasDuckedOrFastFell).toBe(true);
    state = setDucking(state, false);

    // Place obstacle directly overlapping Dino
    state.obstacles.push({
      uid: 99,
      kind: 'sigma',
      label: '∑',
      x: DINO_X + 6,
      y: GROUND_Y - 30,
      width: 26,
      height: 30,
      passed: false,
    });

    state = stepDino(state, 0.016, 2000, () => 0.5);
    expect(state.status).toBe('gameover');

    // Cooldown prevents accidental immediate restart
    const tooEarly = triggerJump(state, 2000 + RESTART_COOLDOWN_MS - 50);
    expect(tooEarly.status).toBe('gameover');

    const restarted = triggerJump(state, 2000 + RESTART_COOLDOWN_MS + 50);
    expect(restarted.status).toBe('running');
  });

  it('tracks tutorial steps, hints, and safe localStorage persistence', () => {
    const tut = createDinoState({ isTutorial: true });
    expect(getTutorialProgress(tut).stepIndex).toBe(0);
    expect(getDinoHint(tut).title.length).toBeGreaterThan(0);

    tut.hasJumped = true;
    tut.obstaclesCleared = 1;
    expect(getTutorialProgress(tut).stepIndex).toBe(1);

    tut.hasDuckedOrFastFell = true;
    expect(getTutorialProgress(tut).stepIndex).toBe(2);

    tut.obstaclesCleared = 3;
    expect(getTutorialProgress(tut).completed).toBe(true);

    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    } as Storage;

    saveDinoData({ highScore: 1420, theme: 'math404', muted: true }, mockStorage);
    expect(loadDinoSave(mockStorage)).toEqual({
      highScore: 1420,
      theme: 'math404',
      muted: true,
    });

    store.set('dino_run_v1', '{bad');
    expect(loadDinoSave(mockStorage)).toEqual({
      highScore: 0,
      theme: 'classic',
      muted: false,
    });
  });

  it('supports math404 theme, pterodactyl hints, and restarts cleanly after cooldown', () => {
    let state = createDinoState({ theme: 'math404' });
    state = startDinoRun(state);
    expect(state.status).toBe('running');
    expect(state.theme).toBe('math404');

    // Step a few frames to advance simulation
    for (let i = 0; i < 15; i++) {
      state = stepDino(state, 0.03, 2000 + i * 30, () => 0.5);
    }

    // Place a flying hazard ahead for hint coverage
    state.obstacles = [
      {
        uid: 77,
        kind: 'pterodactyl',
        label: 'Pterodactyl',
        x: DINO_X + 75,
        y: 120,
        width: 46,
        height: 36,
        passed: false,
      },
    ];
    const hint = getDinoHint(state);
    expect(hint.title).toContain('Duck');

    state = setDucking(state, true);
    expect(state.isDucking).toBe(true);

    // Force game over and test restart cooldown
    state.status = 'gameover';
    state.gameOverAt = 5000;
    const blocked = triggerJump(state, 5000 + RESTART_COOLDOWN_MS - 50);
    expect(blocked.status).toBe('gameover');
    const restarted = triggerJump(state, 5000 + RESTART_COOLDOWN_MS + 50);
    expect(restarted.status).toBe('running');
  });

  it('exercises obstacle spawning variants, airborne fast-fall, wrap-around, and null storage', () => {
    let state = startDinoRun(createDinoState({ theme: 'math404' }));
    state.score = 200;
    state = triggerJump(state, 1000);
    state = setDucking(state, true); // fast-fall while airborne

    // Drive clouds, formulas, and obstacle spawning past wrap-around edges
    state.clouds[0].x = -200;
    state.formulas[0].x = -200;
    state.spawnTimer = 0;
    state = stepDino(state, 0.03, 1030, () => 0.9); // spawns flyingSign in math404
    expect(state.obstacles.some((o) => o.kind === 'flyingSign')).toBe(true);

    // Classic theme pterodactyl + cactus variants
    let classic = startDinoRun(createDinoState({ theme: 'classic' }));
    classic.score = 200;
    classic.spawnTimer = 0;
    classic = stepDino(classic, 0.03, 1030, () => 0.9);
    expect(classic.obstacles.some((o) => o.kind === 'pterodactyl')).toBe(true);

    state.spawnTimer = 0;
    state = stepDino(state, 0.03, 1060, () => 0.72); // spawns matrix
    expect(state.obstacles.some((o) => o.kind === 'matrix')).toBe(true);

    state.spawnTimer = 0;
    state = stepDino(state, 0.03, 1090, () => 0.45); // spawns integral
    expect(state.obstacles.some((o) => o.kind === 'integral')).toBe(true);

    // Passing obstacles increments obstaclesCleared; idle/gameover step clears soundQueue
    for (const obs of state.obstacles) {
      obs.x = DINO_X - obs.width - 5;
    }
    state = stepDino(state, 0.03, 1120, () => 0.1);
    expect(state.obstaclesCleared).toBeGreaterThan(0);

    const idleStep = stepDino(createDinoState(), 0.03, 1200);
    expect(idleStep.soundQueue).toEqual([]);

    expect(loadDinoSave(null).theme).toBe('classic');
    expect(() => saveDinoData({ highScore: 0, theme: 'classic', muted: false }, null)).not.toThrow();
  });
});
