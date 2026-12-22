import { describe, expect, it } from 'vitest';
import { BANK_CASES, findBankCase } from '../shared/bank';
import { deriveVerdict, validateCase } from '../shared/validate';
import { GAME_CONFIG, rankForScore, type Wager } from '../shared/types';
import { remainingBonus, scoreCall, shuffle } from '../shared/gameLogic';

describe('bank cases', () => {
  it('has at least 6 authored cases', () => {
    expect(BANK_CASES.length).toBeGreaterThanOrEqual(6);
  });

  it('every bank case passes the deterministic solver and metadata rules', () => {
    for (const c of BANK_CASES) {
      const check = validateCase(c);
      expect(check.problems, `${c.id}: ${check.problems.join('; ')}`).toEqual([]);
      expect(check.ok).toBe(true);
      expect(check.derived).toBe(c.verdict);
      expect(c.panel.advocate.line.length).toBeGreaterThan(8);
      expect(c.panel.skeptic.line.length).toBeGreaterThan(8);
    }
  });

  it('all case ids are unique and founders/ventures are fictional', () => {
    const ids = new Set(BANK_CASES.map((c) => c.id));
    expect(ids.size).toBe(BANK_CASES.length);
    const names = new Set(BANK_CASES.map((c) => c.venture.name));
    expect(names.size).toBe(BANK_CASES.length);
  });

  it('balances LEGIT and LARP cases', () => {
    const legit = BANK_CASES.filter((c) => c.verdict === 'LEGIT').length;
    const larp = BANK_CASES.filter((c) => c.verdict === 'LARP').length;
    expect(legit).toBeGreaterThanOrEqual(3);
    expect(larp).toBeGreaterThanOrEqual(3);
  });

  it('finds a case by id', () => {
    expect(findBankCase('bank-aura')?.verdict).toBe('LARP');
    expect(findBankCase('nope')).toBeNull();
  });
});

describe('deterministic solver', () => {
  it('a hard contradiction forces LARP over everything else', () => {
    expect(
      deriveVerdict([
        { weight: 'soft', polarity: 'supports' },
        { weight: 'hard', polarity: 'contradicts' },
      ]),
    ).toBe('LARP');
  });

  it('a hard supporting receipt with no hard contradiction forces LEGIT', () => {
    expect(
      deriveVerdict([
        { weight: 'soft', polarity: 'supports' },
        { weight: 'hard', polarity: 'supports' },
      ]),
    ).toBe('LEGIT');
  });

  it('soft receipts alone never settle a case', () => {
    expect(deriveVerdict([{ weight: 'soft', polarity: 'supports' }])).toBeNull();
  });

  it('two hard contradictions are rejected by the validator', () => {
    const base = structuredClone(findBankCase('bank-aura')!);
    const second = base.receipts.find((r) => r.id === 'A')!;
    second.polarity = 'contradicts';
    const check = validateCase(base);
    expect(check.ok).toBe(false);
    expect(check.problems.join(' ')).toContain('exactly one');
  });

  it('decisive receipt must be hard evidence', () => {
    const base = structuredClone(findBankCase('bank-aura')!);
    base.decisiveReceiptId = 'C'; // soft self-reported README
    const check = validateCase(base);
    expect(check.ok).toBe(false);
  });

  it('rejects a LEGIT case that also carries a hard contradiction', () => {
    const base = structuredClone(findBankCase('bank-shelf')!);
    base.receipts[0].polarity = 'contradicts'; // A was hard neutral
    const check = validateCase(base);
    expect(check.ok).toBe(false);
  });
});

describe('scoring', () => {
  it('correct call at 1x without pin = 100', () => {
    expect(scoreCall(true, 1, false)).toEqual({ correct: true, base: 100, wagerBonus: 0, pinBonus: 0, delta: 100 });
  });
  it('correct call at 3x with decisive pin = 100 + 50 + 60', () => {
    expect(scoreCall(true, 3, true).delta).toBe(GAME_CONFIG.basePoints + 50 + GAME_CONFIG.decisivePinBonus);
  });
  it('wrong call loses 50 x wager and never pays a pin bonus', () => {
    expect(scoreCall(false, 1, true).delta).toBe(-50);
    expect(scoreCall(false, 2, true).delta).toBe(-100);
    expect(scoreCall(false, (3 as Wager), false).delta).toBe(-150);
  });
  it('remaining time pays 6 per second', () => {
    expect(remainingBonus(12.4)).toBe(72);
    expect(remainingBonus(-3)).toBe(0);
  });
  it('ranks climb with score', () => {
    expect(rankForScore(0)).toBe('Vibes Intern');
    expect(rankForScore(600)).toBe('Junior Fact-Checker');
    expect(rankForScore(1200)).toBe('Hype Detective');
    expect(rankForScore(1700)).toBe('Receipt Auditor');
    expect(rankForScore(2500)).toBe('Chief Receipts Officer');
  });
  it('shuffle keeps every item', () => {
    const arr = [1, 2, 3, 4, 5];
    expect(shuffle(arr).sort()).toEqual(arr);
  });
});
