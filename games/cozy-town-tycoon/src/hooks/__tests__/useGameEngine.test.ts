// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialGameState, SAVE_STORAGE_KEY } from '../../game/config';
import { useGameEngine } from '../useGameEngine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function createMockStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('useGameEngine storage & offline earnings persistence', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    container.remove();
  });

  it('renders cleanly when window.localStorage getter throws SecurityError', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });

    let latestEngine: ReturnType<typeof useGameEngine> | null = null;
    function Harness() {
      latestEngine = useGameEngine();
      return React.createElement('div', null, `coins:${latestEngine.state.coins}`);
    }

    const root = createRoot(container);
    act(() => {
      root.render(React.createElement(Harness));
    });

    expect(container.textContent).toBe('coins:0');
    expect(latestEngine!.offlineSummary).toBeNull();

    act(() => {
      root.unmount();
    });
  });

  it('preserves uncollected offline earnings across autosave, beforeunload, and reload, and credits once', () => {
    const storage = createMockStorage();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: storage,
    });

    const now = Date.now();
    const saved = createInitialGameState(now - 120_000);
    saved.staff = { baker: 2, cashier: 2 };
    saved.coins = 50;
    saved.totalCoinsEarned = 50;
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saved));

    let engine: ReturnType<typeof useGameEngine> | null = null;
    function Harness() {
      engine = useGameEngine();
      return React.createElement('div', null, `coins:${engine.state.coins}`);
    }

    // 1. First load computes pending offline earnings
    const root1 = createRoot(container);
    act(() => {
      root1.render(React.createElement(Harness));
    });

    const firstOffline = engine!.offlineSummary;
    expect(firstOffline).not.toBeNull();
    expect(firstOffline!.coinsEarned).toBeGreaterThan(0);
    const expectedEarned = firstOffline!.coinsEarned;
    expect(engine!.state.coins).toBe(50);

    // 2. Autosave (2s) and beforeunload fire BEFORE collection
    act(() => {
      vi.advanceTimersByTime(2500);
      window.dispatchEvent(new Event('beforeunload'));
    });

    act(() => {
      root1.unmount();
    });

    // 3. Reload before collecting: pending offline reward must still be present
    const root2 = createRoot(container);
    act(() => {
      root2.render(React.createElement(Harness));
    });

    expect(engine!.offlineSummary).not.toBeNull();
    expect(engine!.offlineSummary!.coinsEarned).toBe(expectedEarned);
    expect(engine!.state.coins).toBe(50);

    // 4. Collect once (and guard against double collection)
    act(() => {
      engine!.handleCollectOffline();
      engine!.handleCollectOffline();
    });

    expect(engine!.offlineSummary).toBeNull();
    expect(engine!.state.coins).toBe(50 + expectedEarned);

    act(() => {
      root2.unmount();
    });

    // 5. Reload after collection: reward must not be offered again
    const root3 = createRoot(container);
    act(() => {
      root3.render(React.createElement(Harness));
    });

    expect(engine!.offlineSummary).toBeNull();
    expect(engine!.state.coins).toBe(50 + expectedEarned);

    act(() => {
      root3.unmount();
    });
  });
});
