// Shared contract for LARP OR LEGIT — the receipts game.

export type VerdictLabel = 'LEGIT' | 'LARP';
export type ClaimKind = 'code' | 'live' | 'traction' | 'skill' | 'other';
export type ReceiptSource = 'github' | 'web' | 'billing' | 'social' | 'press' | 'registry' | 'readme' | 'doc' | 'other';

/** hard = independent system of record (API, HTTP fetch, registry, billing export). soft = self-published copy. */
export type EvidenceWeight = 'hard' | 'soft';
export type Polarity = 'supports' | 'contradicts' | 'neutral';

export interface GameReceipt {
  /** Exhibit letter: "A", "B", "C", ... */
  id: string;
  source: ReceiptSource;
  /** Where the receipt came from, shown on the card: "GitHub API · @maya-builds/aura-study" */
  sourceLabel: string;
  /** What was pulled: "Commit history" */
  label: string;
  /** Headline fact, mono: "2 commits · 0 tests · no CI" */
  artifact: string;
  /** The receipt body (1-2 sentences of artifact text). */
  snippet: string;
  /** Hidden adjudication metadata, used by the solver and reveal, never rendered before the call. */
  weight: EvidenceWeight;
  polarity: Polarity;
}

export interface PitchFounder {
  name: string;
  handle: string;
  role: string;
}

export interface PitchVenture {
  name: string;
  oneLiner: string;
  category: string;
}

export interface PitchClaim {
  id: string;
  text: string;
  kind: ClaimKind;
}

export interface PanelLine {
  model: string;
  line: string;
}

export interface GameCase {
  id: string;
  origin: 'ai' | 'bank';
  /** "Pitch desk log" one-liner shown with the case, e.g. "Submitted 3 days ago · solo founder". */
  deskNote: string;
  founder: PitchFounder;
  venture: PitchVenture;
  claims: PitchClaim[];
  receipts: GameReceipt[];
  /** Golden answer. */
  verdict: VerdictLabel;
  decisiveReceiptId: string;
  /** One or two sentences explaining the verdict, shown after the call. */
  verdictWhy: string;
  panel: {
    advocate: PanelLine;
    skeptic: PanelLine;
  };
  validatedBy?: string;
}

export interface CaseMeta {
  case: GameCase;
  checks: {
    solver: boolean;
    verifier: boolean;
    verifierModel: string;
    attempts: number;
    ms: number;
  };
}

export interface CaseError {
  error: string;
}

export interface DeskStats {
  /** YYYY-MM-DD */
  day: string;
  generated: number;
  verified: number;
  rejected: number;
  shifts: number;
  calls: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  rank: string;
  called: number;
  correct: number;
  pins: number;
  /** ms epoch when the shift finished */
  at: number;
}

export interface LeaderboardView {
  /** YYYY-MM-DD of the board (UTC day) */
  day: string;
  /** Top ten scores, highest first */
  entries: LeaderboardEntry[];
  /** How many scores the board stored for the day */
  total: number;
}

export interface LeaderboardPost {
  score: number;
  called: number;
  correct: number;
  pins: number;
  name?: string;
  /** Sent together with token to rename an entry that this browser already posted. */
  id?: string;
  token?: string;
}

export interface LeaderboardPostResponse extends LeaderboardView {
  entry: LeaderboardEntry;
  /** 1-based place on today's board, or null if the board was full */
  placement: number | null;
  /** Private key for renaming this entry later. Never shown on the board. */
  token: string;
}

export interface CoachRequest {
  score: number;
  rank: string;
  called: number;
  correct: number;
  total: number;
  wagersWon: number;
  decisivePins: number;
  missed: Array<{ venture: string; trueVerdict: VerdictLabel; called: VerdictLabel; tell: string }>;
  bestCall?: { venture: string; trueVerdict: VerdictLabel; wager: number; pinnedDecisive: boolean };
  secondsLeft: number;
  results: Array<'correct' | 'wrong' | 'missed'>;
}

export interface CoachResult {
  title: string;
  verdict: string;
  tip: string;
  model: string;
}

export const PANEL_MODELS = {
  generator: 'deepseek-v4.1-flash:free',
  verifier: 'deepseek-v4-flash:free',
  advocate: 'mimo-v2.5:free',
  skeptic: 'deepseek-v4-flash:free',
  coach: 'deepseek-v4.1-flash:free',
} as const;

export const GAME_CONFIG = {
  casesPerShift: 6,
  shiftSeconds: 150,
  receiptCostSeconds: 3,
  correctTimeBackSeconds: 5,
  basePoints: 100,
  wrongPenalty: 50,
  decisivePinBonus: 60,
  remainingSecondBonus: 6,
  maxWager: 3,
  bankFirst: true,
} as const;

export const WAGER_OPTIONS = [1, 2, 3] as const;
export type Wager = (typeof WAGER_OPTIONS)[number];

export function rankForScore(score: number): string {
  if (score >= 2200) return 'Chief Receipts Officer';
  if (score >= 1600) return 'Receipt Auditor';
  if (score >= 1000) return 'Hype Detective';
  if (score >= 500) return 'Junior Fact-Checker';
  return 'Vibes Intern';
}
