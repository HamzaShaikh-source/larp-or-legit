// Daily leaderboard rules shared by the API function, the client and the tests.
import { GAME_CONFIG, rankForScore, type LeaderboardEntry, type LeaderboardView } from './types';

export const BOARD_TOP = 10;
/** The day's blob keeps the best 100 scores so the record stays small. */
export const BOARD_CAP = 100;
export const NAME_MAX = 18;
export const DEFAULT_NAME = 'Anonymous';

const PER_CORRECT_MAX =
  GAME_CONFIG.basePoints + 25 * (GAME_CONFIG.maxWager - 1) + GAME_CONFIG.decisivePinBonus;

/** Best score a real shift can earn: every call right at max wager with the pin, plus every second left. */
export const MAX_SCORE =
  GAME_CONFIG.casesPerShift * PER_CORRECT_MAX +
  GAME_CONFIG.shiftSeconds * GAME_CONFIG.remainingSecondBonus;

export interface StoredEntry extends LeaderboardEntry {
  /** Private rename key; stripped from everything the board returns. */
  token: string;
}

export interface BoardRecord {
  day: string;
  entries: StoredEntry[];
  updatedAt: number;
}

export interface ScoreInput {
  score: number;
  called: number;
  correct: number;
  pins: number;
  name?: unknown;
  id?: unknown;
  token?: unknown;
}

export interface CleanScore {
  score: number;
  called: number;
  correct: number;
  pins: number;
}

export interface RecordOutcome {
  record: BoardRecord;
  entry: LeaderboardEntry;
  token: string;
  placement: number | null;
  total: number;
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function randomToken(length = 24): string {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    c.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
    return out;
  }
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_NAME;
  const clean = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX)
    .trim();
  return clean || DEFAULT_NAME;
}

function toCount(value: unknown, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;
  return Math.min(max, Math.max(0, n));
}

/** Returns null when the numbers cannot come from a real shift. */
export function cleanScoreInput(input: ScoreInput): CleanScore | null {
  if (typeof input.score !== 'number' || !Number.isFinite(input.score)) return null;
  const score = Math.trunc(input.score);
  if (score < 0 || score > MAX_SCORE) return null;
  const called = toCount(input.called, GAME_CONFIG.casesPerShift);
  const correct = toCount(input.correct, called);
  const pins = toCount(input.pins, correct);
  const maxPossible = correct * PER_CORRECT_MAX + GAME_CONFIG.shiftSeconds * GAME_CONFIG.remainingSecondBonus;
  if (score > maxPossible) return null;
  return { score, called, correct, pins };
}

function compareEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  return b.score - a.score || a.at - b.at || a.id.localeCompare(b.id);
}

export function emptyBoard(day: string): BoardRecord {
  return { day, entries: [], updatedAt: 0 };
}

/** Defends against malformed or tampered blob data before it reaches the game. */
export function sanitizeBoard(raw: unknown, day: string): BoardRecord {
  const record = raw && typeof raw === 'object' ? (raw as Partial<BoardRecord>) : null;
  const sameDay = !record || typeof record.day !== 'string' || record.day === day;
  const list = sameDay && record && Array.isArray(record.entries) ? record.entries : [];
  const seen = new Set<string>();
  const entries: StoredEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Partial<StoredEntry>;
    if (typeof e.id !== 'string' || !e.id || seen.has(e.id)) continue;
    if (typeof e.score !== 'number' || !Number.isFinite(e.score)) continue;
    const score = Math.trunc(e.score);
    if (score < 0 || score > MAX_SCORE) continue;
    const called = toCount(e.called, GAME_CONFIG.casesPerShift);
    const correct = toCount(e.correct, called);
    const pins = toCount(e.pins, correct);
    seen.add(e.id);
    entries.push({
      id: e.id,
      name: cleanName(e.name),
      score,
      rank: rankForScore(score),
      called,
      correct,
      pins,
      at: typeof e.at === 'number' && Number.isFinite(e.at) ? e.at : 0,
      token: typeof e.token === 'string' ? e.token : '',
    });
  }
  entries.sort(compareEntries);
  return {
    day,
    entries: entries.slice(0, BOARD_CAP),
    updatedAt: record && typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt) ? record.updatedAt : 0,
  };
}

export function toPublicEntry(entry: StoredEntry): LeaderboardEntry {
  const { token: _token, ...rest } = entry;
  return rest;
}

export function boardView(record: BoardRecord): LeaderboardView {
  return {
    day: record.day,
    entries: record.entries.slice(0, BOARD_TOP).map(toPublicEntry),
    total: record.entries.length,
  };
}

/**
 * Pure merge step for one POST: adds a new score, or renames an existing entry when both the
 * entry id and its private token match. The score is locked once posted.
 */
export function recordScore(
  current: BoardRecord | null,
  input: ScoreInput,
  now: number,
  day: string,
  ids: { id: string; token: string } = { id: randomToken(10), token: randomToken(24) },
): RecordOutcome {
  const base = sanitizeBoard(current, day);
  const name = cleanName(input.name);
  const entries = base.entries.slice();
  const renameId = typeof input.id === 'string' ? input.id : '';
  const renameToken = typeof input.token === 'string' ? input.token : '';
  const existingIndex =
    renameId && renameToken
      ? entries.findIndex((e) => e.id === renameId && e.token !== '' && e.token === renameToken)
      : -1;

  let entry: StoredEntry;
  if (existingIndex >= 0) {
    entry = { ...entries[existingIndex], name };
    entries[existingIndex] = entry;
  } else {
    const clean = cleanScoreInput(input);
    if (!clean) throw new Error('Score out of range.');
    entry = {
      id: ids.id,
      name,
      score: clean.score,
      rank: rankForScore(clean.score),
      called: clean.called,
      correct: clean.correct,
      pins: clean.pins,
      at: now,
      token: ids.token,
    };
    entries.push(entry);
  }

  entries.sort(compareEntries);
  const kept = entries.slice(0, BOARD_CAP);
  const position = kept.findIndex((e) => e.id === entry.id);
  return {
    record: { day, entries: kept, updatedAt: now },
    entry: toPublicEntry(entry),
    token: entry.token,
    placement: position >= 0 ? position + 1 : null,
    total: kept.length,
  };
}
