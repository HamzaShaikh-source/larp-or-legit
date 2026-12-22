import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BOARD_CAP,
  BOARD_TOP,
  NAME_MAX,
  boardView,
  cleanName,
  cleanScoreInput,
  recordScore,
  sanitizeBoard,
} from '../shared/leaderboard';

// Fake Blob store that enforces ETag preconditions, so the compare-and-swap loop in store.ts
// is exercised against real conflicts: two writers that read the same ETag cannot both win.
const fake = vi.hoisted(() => {
  const data = new Map<string, string>();
  const etags = new Map<string, string>();
  const stats = { writes: 0, conflicts: 0 };
  let seq = 0;
  const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  const store = {
    async getWithMetadata(key: string) {
      await pause();
      const raw = data.get(key);
      if (raw === undefined) return null;
      return { data: raw, etag: etags.get(key) as string, metadata: {} };
    },
    async get(key: string, opts?: { type?: string }) {
      await pause();
      const raw = data.get(key);
      if (raw === undefined) return null;
      return opts?.type === 'json' ? JSON.parse(raw) : raw;
    },
    async set(key: string, value: string, opts?: { onlyIfNew?: boolean; onlyIfMatch?: string }) {
      await pause();
      const exists = data.has(key);
      if (opts?.onlyIfNew && exists) return { modified: false };
      if (opts?.onlyIfMatch && (!exists || etags.get(key) !== opts.onlyIfMatch)) {
        stats.conflicts += 1;
        return { modified: false };
      }
      data.set(key, value);
      etags.set(key, `e${++seq}`);
      stats.writes += 1;
      return { modified: true, etag: etags.get(key) };
    },
  };
  return {
    store,
    stats,
    reset() {
      data.clear();
      etags.clear();
      stats.writes = 0;
      stats.conflicts = 0;
    },
  };
});

vi.mock('@netlify/blobs', () => ({ getStore: () => fake.store }));

import { addToBoard, readBoardView } from '../netlify/lib/leaderboard';
import { getJson } from '../netlify/lib/store';
import type { BoardRecord } from '../shared/leaderboard';

const DAY = '2026-12-22';
const shift = (score: number, extra: Partial<{ name: string; called: number; correct: number; pins: number }> = {}) => ({
  score,
  called: extra.called ?? 6,
  correct: extra.correct ?? 4,
  pins: extra.pins ?? 2,
  name: extra.name ?? 'Tester',
});

describe('leaderboard rules', () => {
  it('sorts high to low, breaks ties for the earlier finisher and returns placement', () => {
    const a = recordScore(null, shift(800, { name: 'Ada' }), 1000, DAY);
    const b = recordScore(a.record, shift(1200, { name: 'Bo' }), 2000, DAY);
    const c = recordScore(b.record, shift(800, { name: 'Cy' }), 3000, DAY);
    const view = boardView(c.record);
    expect(view.entries.map((e) => e.name)).toEqual(['Bo', 'Ada', 'Cy']);
    expect(view.entries.map((e) => e.score)).toEqual([1200, 800, 800]);
    expect(c.placement).toBe(3);
    expect(c.total).toBe(3);
    expect(view.total).toBe(3);
  });

  it('shows only the top ten and keeps the day capped', () => {
    let record = recordScore(null, shift(100), 1, DAY).record;
    for (let i = 1; i < BOARD_CAP + 5; i++) {
      record = recordScore(record, shift(100 + i * 10), 1 + i, DAY).record;
    }
    expect(record.entries).toHaveLength(BOARD_CAP);
    const view = boardView(record);
    expect(view.entries).toHaveLength(BOARD_TOP);
    expect(view.entries[0].score).toBe(100 + (BOARD_CAP + 4) * 10);
    expect(view.total).toBe(BOARD_CAP);
    const overflow = recordScore(record, shift(50, { name: 'Late' }), 9999, DAY);
    expect(overflow.placement).toBeNull();
    expect(overflow.record.entries).toHaveLength(BOARD_CAP);
  });

  it('renames only with the matching id and private token; the score stays locked', () => {
    const first = recordScore(null, shift(900, { name: 'Ada' }), 1000, DAY);
    const renamed = recordScore(
      first.record,
      { ...shift(900), name: 'Ada L.', id: first.entry.id, token: first.token },
      1500,
      DAY,
    );
    expect(renamed.entry.name).toBe('Ada L.');
    expect(renamed.entry.score).toBe(900);
    expect(renamed.record.entries).toHaveLength(1);

    const forged = recordScore(
      first.record,
      { ...shift(2000, { correct: 6 }), id: first.entry.id, token: 'WRONG', name: 'Mallory' },
      1600,
      DAY,
    );
    expect(forged.record.entries).toHaveLength(2);
    expect(forged.record.entries.find((e) => e.id === first.entry.id)?.name).toBe('Ada');
  });

  it('never exposes private tokens on the public board', () => {
    const rec = recordScore(null, shift(700), 1000, DAY);
    const view = boardView(rec.record);
    expect('token' in view.entries[0]).toBe(false);
    expect(JSON.stringify(view)).not.toContain(rec.token);
    expect(rec.token.length).toBeGreaterThanOrEqual(16);
  });

  it('rejects scores that no real shift can reach and clamps counts', () => {
    expect(cleanScoreInput({ score: 5000, called: 6, correct: 6, pins: 6 })).toBeNull();
    expect(cleanScoreInput({ score: 2000, called: 1, correct: 0, pins: 0 })).toBeNull();
    expect(cleanScoreInput({ score: -1, called: 6, correct: 6, pins: 6 })).toBeNull();
    expect(cleanScoreInput({ score: NaN, called: 6, correct: 6, pins: 6 })).toBeNull();
    expect(cleanScoreInput({ score: 2160, called: 6, correct: 6, pins: 6 })).toEqual({ score: 2160, called: 6, correct: 6, pins: 6 });
    expect(cleanScoreInput({ score: 300, called: 99, correct: 99, pins: 99 })).toEqual({ score: 300, called: 6, correct: 6, pins: 6 });
  });

  it('cleans names: collapse spaces, strip control characters, cap length, default Anonymous', () => {
    expect(cleanName('  Ada   Lovelace  ')).toBe('Ada Lovelace');
    expect(cleanName('Ada\u0000\nL')).toBe('Ada L');
    expect(cleanName('')).toBe('Anonymous');
    expect(cleanName('   ')).toBe('Anonymous');
    expect(cleanName(42)).toBe('Anonymous');
    expect(cleanName('x'.repeat(40))).toHaveLength(NAME_MAX);
  });

  it('drops malformed or wrong-day records from the blob', () => {
    expect(sanitizeBoard({ day: '2026-12-21', entries: [{ id: 'a', score: 100 }] }, DAY).entries).toEqual([]);
    const cleaned = sanitizeBoard(
      {
        day: DAY,
        entries: [
          { id: 'ok', name: 'Ada', score: 600, called: 6, correct: 3, pins: 1, at: 5, token: 't' },
          { id: 'ok', name: 'Dup', score: 700 },
          { id: 'bad-score', score: 99999 },
          { name: 'No id', score: 500 },
          null,
        ],
      },
      DAY,
    );
    expect(cleaned.entries.map((e) => e.id)).toEqual(['ok']);
    expect(cleaned.entries[0].rank).toBe('Junior Fact-Checker');
  });
});

describe('concurrent finishes', () => {
  beforeEach(() => fake.reset());

  it('keeps every score when 12 shifts finish at the same moment (ETag CAS, no lost updates)', async () => {
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) => addToBoard(shift(600 + i * 50, { name: `Player ${i}` }), DAY, 10_000 + i)),
    );

    const stored = await getJson<BoardRecord>(`leaderboard/${DAY}`);
    expect(stored?.entries).toHaveLength(12);
    expect(fake.stats.conflicts).toBeGreaterThan(0);

    const view = await readBoardView(DAY);
    expect(view.total).toBe(12);
    expect(view.entries).toHaveLength(10);
    expect(view.entries.map((e) => e.score)).toEqual([1150, 1100, 1050, 1000, 950, 900, 850, 800, 750, 700]);
    expect(new Set(view.entries.map((e) => e.id)).size).toBe(10);
    expect(results.every((r) => r.placement !== null && r.placement >= 1)).toBe(true);
    expect(results.every((r) => !('token' in r.entry))).toBe(true);
  });

  it('a rename racing with a new score does not drop either change', async () => {
    const first = await addToBoard(shift(900, { name: 'Ada' }), DAY, 1);
    const [renamed, second] = await Promise.all([
      addToBoard({ ...shift(900), name: 'Ada L.', id: first.entry.id, token: first.token }, DAY, 2),
      addToBoard(shift(1000, { name: 'Bo' }), DAY, 3),
    ]);
    const view = await readBoardView(DAY);
    expect(view.total).toBe(2);
    expect(view.entries.map((e) => e.name)).toEqual(['Bo', 'Ada L.']);
    // Placement is a snapshot from the moment of each write; both writes must land and report a place.
    expect(renamed.entry.id).not.toBe(second.entry.id);
    expect(renamed.placement).not.toBeNull();
    expect(second.placement).not.toBeNull();
    expect(second.placement).toBe(1);
  });
});
