import { GAME_CONFIG, type Wager } from './types';

export interface CallScore {
  correct: boolean;
  base: number;
  wagerBonus: number;
  pinBonus: number;
  delta: number;
}

/**
 * Scoring for one call.
 *  Correct: 100 base + 25 for every extra wager step beyond 1× + 60 if you pinned the decisive exhibit.
 *  Wrong:   -50 × wager (conviction cuts both ways).
 *  Uncalled: 0 (the pitch simply expires when the clock hits zero).
 */
export function scoreCall(correct: boolean, wager: Wager, pinnedDecisive: boolean): CallScore {
  const w = Math.min(3, Math.max(1, wager)) as Wager;
  if (!correct) {
    return { correct: false, base: 0, wagerBonus: 0, pinBonus: 0, delta: -GAME_CONFIG.wrongPenalty * w };
  }
  const base = GAME_CONFIG.basePoints;
  const wagerBonus = (w - 1) * 25;
  const pinBonus = pinnedDecisive ? GAME_CONFIG.decisivePinBonus : 0;
  return { correct: true, base, wagerBonus, pinBonus, delta: base + wagerBonus + pinBonus };
}

export function remainingBonus(secondsLeft: number): number {
  return Math.max(0, Math.round(secondsLeft)) * GAME_CONFIG.remainingSecondBonus;
}

/** Deterministic-friendly Fisher–Yates shuffle. */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Seconds a shift would need if you flipped every receipt on every case. */
export function fullFlipCost(receiptCounts: number[]): number {
  return receiptCounts.reduce((sum, n) => sum + n * GAME_CONFIG.receiptCostSeconds, 0);
}
