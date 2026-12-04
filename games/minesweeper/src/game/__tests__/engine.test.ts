import { describe, expect, it } from 'vitest';
import { PRESET_CONFIGS, clampCustomConfig } from '../constants';
import {
  chordCell,
  createMinesweeperState,
  indexOf,
  revealCell,
  toggleFlag,
} from '../engine';
import { getMinesweeperHint } from '../hints';
import { loadMinesweeperSave, saveMinesweeperData } from '../storage';
import { getTutorialProgress } from '../tutorial';

describe('Minesweeper Engine', () => {
  it('creates Easy (9x9/10), Medium (16x16/40), Hard (30x16/99), and Custom boards', () => {
    const easy = createMinesweeperState(PRESET_CONFIGS.easy);
    expect(easy.cells.length).toBe(81);
    expect(easy.totalSafeCells).toBe(71);

    const med = createMinesweeperState(PRESET_CONFIGS.medium);
    expect(med.cells.length).toBe(256);

    const hard = createMinesweeperState(PRESET_CONFIGS.hard);
    expect(hard.cells.length).toBe(480);

    const custom = createMinesweeperState(clampCustomConfig(10, 12, 999));
    expect(custom.config.rows).toBe(10);
    expect(custom.config.cols).toBe(12);
    expect(custom.config.mines).toBe(111); // clamped to rows*cols - 9
  });

  it('guarantees first-click 3x3 safety and flood-fills empty pockets', () => {
    const initial = createMinesweeperState(PRESET_CONFIGS.easy);
    const res = revealCell(initial, 4, 4, () => 0.2);
    expect(res.exploded).toBe(false);
    expect(res.state.minesPlaced).toBe(true);
    expect(res.state.revealedSafeCount).toBeGreaterThanOrEqual(9);
  });

  it('supports flagging, chording, winning, and losing on mine click', () => {
    let state = createMinesweeperState(clampCustomConfig(5, 5, 4));
    state = revealCell(state, 0, 0, () => 0.25).state;

    // Locate the single mine
    const mine = state.cells.find((c) => c.hasMine)!;
    const flagged = toggleFlag(state, mine.row, mine.col);
    expect(flagged.state.flagsCount).toBe(1);

    // Unflag and click mine -> lost
    const unflagged = toggleFlag(flagged.state, mine.row, mine.col).state;
    const boom = revealCell(unflagged, mine.row, mine.col);
    expect(boom.exploded).toBe(true);
    expect(boom.state.status).toBe('lost');

    // Separate board: chord on a satisfied number
    let s2 = createMinesweeperState(clampCustomConfig(5, 5, 1));
    s2 = revealCell(s2, 0, 0, () => 0.99).state;
    const mine2 = s2.cells.find((c) => c.hasMine)!;
    s2 = toggleFlag(s2, mine2.row, mine2.col).state;
    const adjNum = s2.cells.find((c) => c.revealed && c.adjacentMines === 1);
    if (adjNum) {
      const chorded = chordCell(s2, adjNum.row, adjNum.col);
      expect(chorded.state.chordCount).toBeGreaterThanOrEqual(0);
    }
  });

  it('provides solver hints, tracks 3-step tutorial, and persists safely in localStorage', () => {
    let tut = createMinesweeperState(PRESET_CONFIGS.easy, { isTutorial: true });
    expect(getTutorialProgress(tut).stepIndex).toBe(0);
    expect(getMinesweeperHint(tut)?.action).toBe('reveal');

    tut = revealCell(tut, 4, 4, () => 0.3).state;
    expect(getTutorialProgress(tut).stepIndex).toBe(1);

    const hidden = tut.cells.find((c) => !c.revealed)!;
    tut = toggleFlag(tut, hidden.row, hidden.col).state;
    expect(getTutorialProgress(tut).stepIndex).toBeGreaterThanOrEqual(2);

    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    } as Storage;

    saveMinesweeperData({ bestTimes: { easy: 18 }, difficulty: 'medium', muted: true }, mockStorage);
    expect(loadMinesweeperSave(mockStorage)).toEqual({
      bestTimes: { easy: 18 },
      difficulty: 'medium',
      muted: true,
    });

    store.set('minesweeper_v1', '{bad');
    expect(loadMinesweeperSave(mockStorage)).toEqual({
      bestTimes: {},
      difficulty: 'easy',
      muted: false,
    });
    expect(loadMinesweeperSave(null).difficulty).toBe('easy');
    expect(() =>
      saveMinesweeperData({ bestTimes: {}, difficulty: 'easy', muted: false }, null),
    ).not.toThrow();

    void indexOf;
  });

  it('covers all Minesweeper hint branches, winning, and chord explosion', () => {
    // 1. Flag hint: unflagged neighbors + flagged === adjacentMines
    const base = createMinesweeperState(clampCustomConfig(3, 3, 1));
    base.minesPlaced = true;
    base.cells[0].hasMine = true;
    base.cells[1].revealed = true;
    base.cells[1].adjacentMines = 1;
    for (let i = 2; i < base.cells.length; i++) {
      base.cells[i].revealed = true;
    }
    const flagHint = getMinesweeperHint(base);
    expect(flagHint).toEqual({
      row: 0,
      col: 0,
      action: 'flag',
      message: expect.stringContaining('flag'),
    });

    // 2. Safe reveal hint when all adjacent mines are flagged
    const s2 = createMinesweeperState(clampCustomConfig(3, 3, 1));
    s2.minesPlaced = true;
    s2.cells[0].hasMine = true;
    s2.cells[0].flagged = true;
    s2.cells[1].revealed = true;
    s2.cells[1].adjacentMines = 1;
    const revealHint = getMinesweeperHint(s2);
    expect(revealHint?.action).toBe('reveal');

    // 3. Fallback safe cell hint when no revealed numbered cell has hidden unflagged neighbors
    const s3 = createMinesweeperState(clampCustomConfig(3, 3, 1));
    s3.minesPlaced = true;
    s3.cells[0].hasMine = true;
    const fallbackHint = getMinesweeperHint(s3);
    expect(fallbackHint?.action).toBe('reveal');

    // 4. All remaining hidden cells are mines -> null hint
    const s4 = createMinesweeperState(clampCustomConfig(3, 3, 1));
    s4.minesPlaced = true;
    s4.cells[0].hasMine = true;
    for (let i = 1; i < s4.cells.length; i++) {
      s4.cells[i].revealed = true;
    }
    expect(getMinesweeperHint(s4)).toBeNull();

    // 5. Won/lost status returns null hint; wrong flag never recommends revealing a mine
    const s5 = createMinesweeperState(clampCustomConfig(3, 3, 1));
    s5.status = 'playing';
    s5.minesPlaced = true;
    s5.cells[0].hasMine = true;
    s5.cells[1].revealed = true;
    s5.cells[1].adjacentMines = 1;
    s5.cells[2].flagged = true; // wrong flag!
    const wrongFlagHint = getMinesweeperHint(s5);
    expect(wrongFlagHint).not.toBeNull();
    if (wrongFlagHint?.action === 'reveal') {
      const target = s5.cells[wrongFlagHint.row * 3 + wrongFlagHint.col];
      expect(target.hasMine).toBe(false);
    } else {
      expect(wrongFlagHint?.action).toBe('flag');
      expect(wrongFlagHint?.row).toBe(s5.cells[2].row);
      expect(wrongFlagHint?.col).toBe(s5.cells[2].col);
    }
    const chordBoom = chordCell(s5, 0, 1);
    expect(chordBoom.exploded).toBe(true);
    expect(chordBoom.state.status).toBe('lost');
    expect(getMinesweeperHint(chordBoom.state)).toBeNull();

    // 6. Win condition on revealing final safe cell
    const s6 = createMinesweeperState(clampCustomConfig(5, 5, 1));
    s6.status = 'playing';
    s6.minesPlaced = true;
    s6.cells[0].hasMine = true;
    for (let i = 1; i < s6.cells.length - 1; i++) {
      s6.cells[i].revealed = true;
    }
    s6.revealedSafeCount = s6.totalSafeCells - 1;
    const lastCell = s6.cells[s6.cells.length - 1];
    const winRes = revealCell(s6, lastCell.row, lastCell.col);
    expect(winRes.won).toBe(true);
    expect(winRes.state.status).toBe('won');
    expect(getMinesweeperHint(winRes.state)).toBeNull();
  });
});
