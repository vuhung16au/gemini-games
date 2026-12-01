import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../constants';
import {
  createMarioState,
  createTutorialMarioState,
  stepMario,
} from '../engine';
import { getMarioHint } from '../hints';
import { loadMarioSave, saveMarioData } from '../storage';
import { getTutorialProgress } from '../tutorial';
import type { PlayerInput } from '../types';

const IDLE: PlayerInput = {
  left: false,
  right: false,
  crouch: false,
  jumpPressed: false,
  jumpHeld: false,
  run: false,
  firePressed: false,
};

describe('Super Mario Bros (1985) Engine', () => {
  it('loads all World 1 levels (1-1 to 1-4) with valid goals and themes', () => {
    expect(createMarioState('1-1').theme).toBe('overworld');
    expect(createMarioState('1-2').theme).toBe('underground');
    expect(createMarioState('1-3').theme).toBe('athletic');
    const castle = createMarioState('1-4');
    expect(castle.theme).toBe('castle');
    expect(castle.goalType).toBe('axe');
    expect(castle.enemies.some((e) => e.kind === 'bowser')).toBe(true);
  });

  it('supports running, variable jumping, and bumping ? blocks for power-ups', () => {
    let state = createMarioState('1-1');
    const startX = state.players[0].x;

    // Move right and jump
    state = stepMario(state, { ...IDLE, right: true, jumpPressed: true, jumpHeld: true }, 0.016);
    expect(state.players[0].vy).toBeLessThan(0);
    for (let i = 0; i < 10; i++) {
      state = stepMario(state, { ...IDLE, right: true, jumpHeld: true }, 0.016);
    }
    expect(state.players[0].x).toBeGreaterThan(startX);

    // Position Small Mario directly under the mushroom ? block at (17, 6) and jump into it
    state.players[0].x = 17 * TILE_SIZE + 4;
    state.players[0].y = 7 * TILE_SIZE + 2;
    state.players[0].vy = -260;
    state = stepMario(state, IDLE, 0.03);
    expect(state.tiles[6 * state.widthTiles + 17]).toBe('used');
    expect(state.items.some((it) => it.kind === 'mushroom')).toBe(true);
  });

  it('stomps Goombas and kicks Koopa shells', () => {
    let state = createMarioState('1-1');
    const goomba = state.enemies.find((e) => e.kind === 'goomba')!;
    state.players[0].x = goomba.x;
    state.players[0].y = goomba.y - state.players[0].height + 2;
    state.players[0].vy = 180;

    state = stepMario(state, IDLE, 0.016);
    expect(state.enemiesStomped).toBe(1);
    expect(state.players[0].vy).toBeLessThan(0);
  });

  it('collapses the 1-4 bridge and triggers Toad victory on Axe contact', () => {
    let state = createMarioState('1-4');
    state.players[0].x = state.goalX;
    state.players[0].y = state.goalY;

    state = stepMario(state, IDLE, 0.016);
    expect(state.phase).toBe('victory');
    expect(state.tiles.includes('bridge')).toBe(false);
    expect(state.enemies.length).toBe(0);
  });

  it('tracks tutorial steps, hints, and safe localStorage persistence', () => {
    const tut = createTutorialMarioState();
    expect(getTutorialProgress(tut).stepIndex).toBe(0);
    expect(getMarioHint(tut).title.length).toBeGreaterThan(0);

    tut.blocksHit = 1;
    expect(getTutorialProgress(tut).stepIndex).toBe(1);

    tut.mushroomsCollected = 1;
    expect(getTutorialProgress(tut).stepIndex).toBe(2);

    tut.enemiesStomped = 1;
    expect(getTutorialProgress(tut).stepIndex).toBe(3);

    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    } as Storage;

    saveMarioData({ highScore: 12400, highestLevel: '1-3', muted: true }, mockStorage);
    expect(loadMarioSave(mockStorage)).toEqual({
      highScore: 12400,
      highestLevel: '1-3',
      muted: true,
    });

    store.set('super_mario_bros_v1', '{broken');
    expect(loadMarioSave(mockStorage)).toEqual({
      highScore: 0,
      highestLevel: '1-1',
      muted: false,
    });
  });

  it('handles Fire Mario crouching, running, and hints across levels', () => {
    let state = createMarioState('1-1');
    state.players[0].form = 'fire';

    // Crouch as big/fire Mario
    state = stepMario(state, { ...IDLE, crouch: true }, 0.016);
    expect(typeof state.players[0].crouching).toBe('boolean');

    // Run left & right and jump
    state = stepMario(state, { ...IDLE, right: true, run: true }, 0.03);
    expect(state.players[0].vx).toBeGreaterThan(0);
    state = stepMario(state, { ...IDLE, left: true, jumpPressed: true, jumpHeld: true }, 0.03);
    expect(state.players[0].vy).toBeLessThan(0);

    // Step through 1-2, 1-3, and 1-4 hints
    const s12 = createMarioState('1-2');
    expect(getMarioHint(s12).title.length).toBeGreaterThan(0);
    const s13 = createMarioState('1-3');
    expect(getMarioHint(s13).title.length).toBeGreaterThan(0);
    let s14 = createMarioState('1-4');
    s14 = stepMario(s14, { ...IDLE, right: true }, 0.03);
    expect(getMarioHint(s14).title.length).toBeGreaterThan(0);
  });

  it('exercises fireballs, item pickups, koopa shells, moving platforms, damage, and stage clear', () => {
    // 1. Fire Mario fireball throw, bounce, and enemy hit
    let s1 = createMarioState('1-1');
    s1.players[0].form = 'fire';
    s1.players[0].x = 4 * TILE_SIZE;
    s1.players[0].y = 10 * TILE_SIZE - s1.players[0].height;
    s1.enemies.push({
      uid: 901,
      kind: 'goomba',
      x: 7 * TILE_SIZE,
      y: 10 * TILE_SIZE - 26,
      vx: -30,
      vy: 0,
      width: 26,
      height: 26,
      alive: true,
      hp: 1,
    });
    s1 = stepMario(s1, { ...IDLE, firePressed: true }, 0.03);
    expect(s1.fireballs).toHaveLength(1);
    for (let i = 0; i < 20; i++) {
      s1 = stepMario(s1, IDLE, 0.03);
    }
    expect(s1.enemiesStomped).toBeGreaterThanOrEqual(1);

    // 2. Collect all item types (coin, mushroom, flower, star, oneup)
    const px = s1.players[0].x;
    const py = s1.players[0].y;
    s1.players[0].form = 'small';
    s1.items.push(
      { uid: 910, kind: 'coin', x: px, y: py, vx: 0, vy: 0, width: 20, height: 20 },
      { uid: 911, kind: 'mushroom', x: px, y: py, vx: 60, vy: 0, width: 24, height: 24 },
      { uid: 912, kind: 'flower', x: px, y: py, vx: 0, vy: 0, width: 24, height: 24 },
      { uid: 913, kind: 'star', x: px, y: py, vx: 60, vy: 0, width: 24, height: 24 },
      { uid: 914, kind: 'oneup', x: px, y: py, vx: 60, vy: 0, width: 24, height: 24 },
    );
    s1 = stepMario(s1, IDLE, 0.016);
    expect(s1.players[0].form).toBe('fire');
    expect(s1.players[0].starTimer).toBeGreaterThan(0);
    expect(s1.players[0].lives).toBeGreaterThanOrEqual(4);

    // Star Mario defeats Goomba on touch
    s1.enemies.push({
      uid: 920,
      kind: 'goomba',
      x: s1.players[0].x,
      y: s1.players[0].y,
      vx: 0,
      vy: 0,
      width: 26,
      height: 26,
      alive: true,
      hp: 1,
    });
    s1 = stepMario(s1, IDLE, 0.016);
    expect(s1.enemies.find((e) => e.uid === 920)?.alive).toBe(false);

    // 3. Stomp Koopa into shell, kick shell into another Goomba
    let sk = createMarioState('1-1');
    sk.enemies = [
      {
        uid: 930,
        kind: 'koopa',
        x: 5 * TILE_SIZE,
        y: 10 * TILE_SIZE - 38,
        vx: 0,
        vy: 0,
        width: 26,
        height: 38,
        alive: true,
        hp: 1,
      },
      {
        uid: 931,
        kind: 'goomba',
        x: 6 * TILE_SIZE,
        y: 10 * TILE_SIZE - 26,
        vx: 0,
        vy: 0,
        width: 26,
        height: 26,
        alive: true,
        hp: 1,
      },
    ];
    sk.players[0].x = 5 * TILE_SIZE;
    sk.players[0].y = 10 * TILE_SIZE - 38 - sk.players[0].height + 2;
    sk.players[0].vy = 180;
    sk = stepMario(sk, IDLE, 0.016);
    expect(sk.enemies[0].kind).toBe('shell');
    // Kick shell right
    sk.players[0].x = sk.enemies[0].x - 10;
    sk.players[0].y = sk.enemies[0].y;
    sk.players[0].vy = 0;
    sk = stepMario(sk, IDLE, 0.016);
    for (let i = 0; i < 15; i++) {
      sk = stepMario(sk, IDLE, 0.016);
    }
    expect(sk.enemies.some((e) => e.uid === 931)).toBe(false);

    // 4. Flagpole stage_clear on 1-1
    let sGoal = createMarioState('1-1');
    sGoal.players[0].x = sGoal.goalX;
    sGoal.players[0].y = sGoal.goalY - 40;
    sGoal = stepMario(sGoal, IDLE, 0.016);
    expect(sGoal.phase).toBe('stage_clear');

    // 5. Moving platforms (1-3), Bowser + Fire Bars (1-4), damage, pit, timeout, and null storage
    let s13 = createMarioState('1-3');
    for (let i = 0; i < 10; i++) s13 = stepMario(s13, IDLE, 0.05);
    expect(s13.platforms.length).toBeGreaterThan(0);

    let s14 = createMarioState('1-4');
    s14.cameraX = 70 * TILE_SIZE;
    s14.players[0].x = 72 * TILE_SIZE;
    s14.enemies[0].timer = 0.01;
    s14 = stepMario(s14, IDLE, 0.03);
    expect(s14.fireballs.some((f) => f.owner === 'bowser')).toBe(true);

    // Damage Super -> Small, then Small -> pit -> game_over
    let sDmg = createMarioState('1-1');
    sDmg.players[0].form = 'super';
    sDmg.players[0].lives = 1;
    sDmg.players[0].x = 5 * TILE_SIZE;
    sDmg.players[0].y = 10 * TILE_SIZE - sDmg.players[0].height;
    sDmg.enemies = [
      {
        uid: 940,
        kind: 'goomba',
        x: sDmg.players[0].x,
        y: sDmg.players[0].y + 10,
        vx: 0,
        vy: 0,
        width: 26,
        height: 26,
        alive: true,
        hp: 1,
      },
    ];
    sDmg = stepMario(sDmg, IDLE, 0.016);
    expect(sDmg.players[0].form).toBe('small');

    // Time out triggers game_over at 1 life
    sDmg.players[0].invulnTimer = 0;
    sDmg.timeLeft = 0.01;
    sDmg = stepMario(sDmg, IDLE, 0.05);
    expect(sDmg.phase).toBe('game_over');

    // Null storage fallback
    expect(loadMarioSave(null).highestLevel).toBe('1-1');
    expect(() =>
      saveMarioData({ highScore: 0, highestLevel: '1-1', muted: false }, null),
    ).not.toThrow();
  });
});
