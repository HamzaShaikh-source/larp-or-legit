import type { LeaderboardPostResponse, LeaderboardView } from '../../shared/types';
import {
  boardView,
  emptyBoard,
  randomToken,
  recordScore,
  sanitizeBoard,
  type BoardRecord,
  type RecordOutcome,
  type ScoreInput,
} from '../../shared/leaderboard';
import { getJson, updateJson } from './store';

export function boardKey(day: string): string {
  return `leaderboard/${day}`;
}

export async function readBoard(day: string): Promise<BoardRecord> {
  try {
    return sanitizeBoard(await getJson<BoardRecord>(boardKey(day)), day);
  } catch {
    return emptyBoard(day);
  }
}

export async function readBoardView(day: string): Promise<LeaderboardView> {
  return boardView(await readBoard(day));
}

/**
 * Adds a score (or renames an existing entry) with an ETag compare-and-swap loop, so shifts that
 * finish together merge into one board instead of overwriting each other.
 */
export async function addToBoard(input: ScoreInput, day: string, now = Date.now()): Promise<LeaderboardPostResponse> {
  // Ids are generated once per call; CAS retries reuse them so a retried insert keeps one id.
  const ids = { id: randomToken(10), token: randomToken(24) };
  const holder: { outcome: RecordOutcome | null } = { outcome: null };
  const result = await updateJson<BoardRecord>(boardKey(day), (current) => {
    const outcome = recordScore(sanitizeBoard(current, day), input, now, day, ids);
    holder.outcome = outcome;
    return outcome.record;
  });
  const outcome = holder.outcome;
  if (!outcome) throw new Error('Leaderboard update produced no result.');
  const view = boardView(sanitizeBoard(result.value, day));
  return { ...view, entry: outcome.entry, placement: outcome.placement, token: outcome.token };
}
