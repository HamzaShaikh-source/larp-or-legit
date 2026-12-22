import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { BANK_CASES } from '../../shared/bank';
import {
  GAME_CONFIG,
  rankForScore,
  type CoachRequest,
  type CoachResult,
  type DeskStats,
  type GameCase,
  type LeaderboardEntry,
  type PanelLine,
  type VerdictLabel,
  type Wager,
} from '../../shared/types';
import { remainingBonus, scoreCall, shuffle, type CallScore } from '../../shared/gameLogic';
import { cleanName } from '../../shared/leaderboard';
import { api } from './api';

export type Screen = 'lobby' | 'shift' | 'results';
export type DeskActivity = 'idle' | 'pool' | 'writing' | 'filling' | 'verifying';

export interface ResultEntry {
  case: GameCase;
  /** null = the clock ran out before a call. */
  called: VerdictLabel | null;
  wager: Wager;
  pinned: string | null;
  pinnedDecisive: boolean;
  correct: boolean | null;
  delta: number;
  breakdown: CallScore | null;
  secondsAtCall: number | null;
}

export interface PanelData {
  advocate: PanelLine;
  skeptic: PanelLine;
  generated: boolean;
  loading?: boolean;
}

export interface RevealState {
  called: VerdictLabel;
  correct: boolean;
  pinnedDecisive: boolean;
  pinned: string | null;
  wager: Wager;
  breakdown: CallScore;
  secondsAtCall: number;
  timeBack: number;
}

export interface ShiftState {
  screen: Screen;
  shiftNo: number;
  deck: GameCase[];
  index: number;
  results: ResultEntry[];
  flipped: string[];
  pinned: string | null;
  wager: Wager;
  reveal: RevealState | null;
  timerLeft: number;
  score: number;
  endBonus: number;
  finalScore: number | null;
  timedOut: boolean;
  paused: boolean;
  panels: Record<string, PanelData>;
  aiMode: boolean;
}

export interface BestRecord {
  score: number;
  rank: string;
  at: number;
}

export interface CoachState {
  loading: boolean;
  data: CoachResult | null;
  error: string | null;
}

export interface BoardState {
  loading: boolean;
  entries: LeaderboardEntry[];
  total: number;
  placement: number | null;
  myId: string | null;
  error: string | null;
  posted: boolean;
}

type Action =
  | { type: 'START'; deck: GameCase[]; aiMode: boolean; shiftNo: number }
  | { type: 'TICK'; dt: number }
  | { type: 'FLIP'; id: string }
  | { type: 'PIN'; id: string }
  | { type: 'WAGER'; value: Wager }
  | { type: 'CALL'; called: VerdictLabel }
  | { type: 'NEXT' }
  | { type: 'TIMEOUT' }
  | { type: 'FINISH_EARLY' }
  | { type: 'REPLACE_CASE'; slot: number; case: GameCase }
  | { type: 'PANEL'; caseId: string; data: PanelData }
  | { type: 'PAUSE'; value: boolean }
  | { type: 'TOGGLE_AI' }
  | { type: 'LOBBY' };

const LS_BEST = 'larp-or-legit:best:v1';
const LS_AI = 'larp-or-legit:ai:v1';
const LS_NAME = 'larp-or-legit:name:v1';

function readBest(): BestRecord | null {
  try {
    const raw = window.localStorage.getItem(LS_BEST);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<BestRecord>;
    if (typeof p.score === 'number' && typeof p.rank === 'string') {
      return { score: p.score, rank: p.rank, at: Number(p.at) || 0 };
    }
  } catch {
    /* ignore */
  }
  return null;
}

function readAiMode(): boolean {
  try {
    return window.localStorage.getItem(LS_AI) !== '0';
  } catch {
    return true;
  }
}

function readDeskName(): string {
  try {
    return window.localStorage.getItem(LS_NAME) || '';
  } catch {
    return '';
  }
}

function writeDeskName(name: string): void {
  try {
    window.localStorage.setItem(LS_NAME, name);
  } catch {
    /* ignore */
  }
}

const EMPTY_BOARD: BoardState = { loading: false, entries: [], total: 0, placement: null, myId: null, error: null, posted: false };

function initialState(): ShiftState {
  return {
    screen: 'lobby',
    shiftNo: 0,
    deck: [],
    index: 0,
    results: [],
    flipped: [],
    pinned: null,
    wager: 1,
    reveal: null,
    timerLeft: GAME_CONFIG.shiftSeconds,
    score: 0,
    endBonus: 0,
    finalScore: null,
    timedOut: false,
    paused: false,
    panels: {},
    aiMode: readAiMode(),
  };
}

function missedEntry(c: GameCase): ResultEntry {
  return {
    case: c,
    called: null,
    wager: 1,
    pinned: null,
    pinnedDecisive: false,
    correct: null,
    delta: 0,
    breakdown: null,
    secondsAtCall: null,
  };
}

function reducer(state: ShiftState, action: Action): ShiftState {
  switch (action.type) {
    case 'START':
      return {
        ...state,
        screen: 'shift',
        shiftNo: action.shiftNo,
        deck: action.deck,
        index: 0,
        results: [],
        flipped: [],
        pinned: null,
        wager: 1,
        reveal: null,
        timerLeft: GAME_CONFIG.shiftSeconds,
        score: 0,
        endBonus: 0,
        finalScore: null,
        timedOut: false,
        paused: false,
        aiMode: action.aiMode,
      };

    case 'TICK': {
      if (state.screen !== 'shift' || state.reveal || state.paused || state.timerLeft <= 0) return state;
      return { ...state, timerLeft: Math.max(0, state.timerLeft - action.dt) };
    }

    case 'FLIP': {
      if (state.screen !== 'shift' || state.reveal || state.paused) return state;
      if (state.timerLeft <= 0 || state.flipped.includes(action.id)) return state;
      return {
        ...state,
        flipped: [...state.flipped, action.id],
        timerLeft: Math.max(0, state.timerLeft - GAME_CONFIG.receiptCostSeconds),
      };
    }

    case 'PIN': {
      if (state.screen !== 'shift' || state.reveal || state.paused) return state;
      if (!state.flipped.includes(action.id)) return state;
      return { ...state, pinned: state.pinned === action.id ? null : action.id };
    }

    case 'WAGER': {
      if (state.screen !== 'shift' || state.reveal || state.paused) return state;
      return { ...state, wager: action.value };
    }

    case 'CALL': {
      if (state.screen !== 'shift' || state.reveal || state.paused || state.timerLeft <= 0) return state;
      const c = state.deck[state.index];
      if (!c) return state;
      const correct = action.called === c.verdict;
      const pinnedDecisive = state.pinned === c.decisiveReceiptId;
      const breakdown = scoreCall(correct, state.wager, pinnedDecisive);
      const nextScore = correct ? state.score + breakdown.delta : Math.max(0, state.score + breakdown.delta);
      const nextTimer = correct ? Math.min(GAME_CONFIG.shiftSeconds, state.timerLeft + GAME_CONFIG.correctTimeBackSeconds) : state.timerLeft;
      const timeBack = correct ? Math.max(0, nextTimer - state.timerLeft) : 0;
      const entry: ResultEntry = {
        case: c,
        called: action.called,
        wager: state.wager,
        pinned: state.pinned,
        pinnedDecisive,
        correct,
        delta: breakdown.delta,
        breakdown,
        secondsAtCall: state.timerLeft,
      };
      return {
        ...state,
        results: [...state.results, entry],
        score: nextScore,
        timerLeft: nextTimer,
        reveal: {
          called: action.called,
          correct,
          pinnedDecisive,
          pinned: state.pinned,
          wager: state.wager,
          breakdown,
          secondsAtCall: state.timerLeft,
          timeBack,
        },
      };
    }

    case 'NEXT': {
      if (state.screen !== 'shift' || !state.reveal) return state;
      if (state.index + 1 >= state.deck.length) {
        const bonus = remainingBonus(state.timerLeft);
        return {
          ...state,
          screen: 'results',
          reveal: null,
          paused: false,
          endBonus: bonus,
          finalScore: state.score + bonus,
        };
      }
      return {
        ...state,
        index: state.index + 1,
        flipped: [],
        pinned: null,
        wager: 1,
        reveal: null,
        paused: false,
      };
    }

    case 'TIMEOUT': {
      if (state.screen !== 'shift' || state.reveal) return state;
      const rest = state.deck.slice(state.index).map(missedEntry);
      return {
        ...state,
        results: [...state.results, ...rest],
        timerLeft: 0,
        reveal: null,
        paused: false,
        timedOut: true,
        endBonus: 0,
        finalScore: state.score,
        screen: 'results',
      };
    }

    case 'FINISH_EARLY': {
      if (state.screen !== 'shift' || state.reveal) return state;
      const rest = state.deck.slice(state.index).map(missedEntry);
      return {
        ...state,
        results: [...state.results, ...rest],
        reveal: null,
        paused: false,
        timedOut: false,
        endBonus: 0,
        finalScore: state.score,
        screen: 'results',
      };
    }

    case 'REPLACE_CASE': {
      if (state.screen !== 'shift') return state;
      if (action.slot <= state.index || action.slot >= state.deck.length) return state;
      if (state.deck.some((c) => c.id === action.case.id)) return state;
      const deck = state.deck.slice();
      deck[action.slot] = action.case;
      return { ...state, deck };
    }

    case 'PANEL':
      return { ...state, panels: { ...state.panels, [action.caseId]: action.data } };

    case 'PAUSE': {
      if (state.screen !== 'shift' || state.reveal) return state;
      return { ...state, paused: action.value };
    }

    case 'TOGGLE_AI':
      return { ...state, aiMode: !state.aiMode };

    case 'LOBBY':
      return { ...state, screen: 'lobby', reveal: null, paused: false, timedOut: false };

    default:
      return state;
  }
}

function buildBankDeck(seen: Set<string>): GameCase[] {
  const pick = (verdict: VerdictLabel, n: number): GameCase[] => {
    const pool = shuffle(BANK_CASES.filter((c) => c.verdict === verdict));
    const fresh = pool.filter((c) => !seen.has(c.id));
    const rest = pool.filter((c) => seen.has(c.id));
    return [...fresh, ...rest].slice(0, n);
  };
  const larp = pick('LARP', 3);
  const legit = pick('LEGIT', 3);
  return shuffle([...larp, ...legit]).slice(0, GAME_CONFIG.casesPerShift);
}

export function fallbackLine(c: GameCase, role: 'advocate' | 'skeptic'): PanelLine {
  const authored = c.panel?.[role];
  if (authored && authored.line.length >= 8) return authored;
  if (role === 'advocate') {
    return { model: 'House counsel', line: `Give ${c.venture.name} a fair hearing — early teams deserve the benefit of the doubt.` };
  }
  return { model: 'House counsel', line: `Polished copy is not a receipt. Check what ${c.venture.name} can actually prove.` };
}

export function buildCoachRequest(state: ShiftState): CoachRequest {
  const entries = state.results;
  const called = entries.filter((e) => e.called !== null);
  const correct = entries.filter((e) => e.correct === true);
  const missed = entries
    .filter((e) => e.called !== null && e.correct === false)
    .map((e) => ({
      venture: e.case.venture.name,
      trueVerdict: e.case.verdict,
      called: e.called as VerdictLabel,
      tell: e.case.verdictWhy.slice(0, 180),
    }));
  const wagersWon = correct.reduce((sum, e) => sum + e.wager, 0);
  const decisivePins = correct.filter((e) => e.pinnedDecisive).length;
  const best = correct.slice().sort((a, b) => b.delta - a.delta)[0];
  const finalScore = state.finalScore ?? state.score;
  return {
    score: finalScore,
    rank: rankForScore(finalScore),
    called: called.length,
    correct: correct.length,
    total: entries.length,
    wagersWon,
    decisivePins,
    missed,
    bestCall: best
      ? {
          venture: best.case.venture.name,
          trueVerdict: best.case.verdict,
          wager: best.wager,
          pinnedDecisive: best.pinnedDecisive,
        }
      : undefined,
    secondsLeft: Math.round(state.timerLeft),
    results: entries.map((e) => (e.correct === true ? 'correct' : e.called !== null ? 'wrong' : 'missed')),
  };
}

export function useShift() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const tokenRef = useRef(0);
  const shiftCounterRef = useRef(0);
  const seenRef = useRef<Set<string>>(new Set());
  const recordedShiftRef = useRef(0);
  const panelRequestedRef = useRef<Set<string>>(new Set());
  const boardCredRef = useRef<{ id: string; token: string } | null>(null);

  const [activity, setActivity] = useState<DeskActivity>('idle');
  const [stats, setStats] = useState<DeskStats | null>(null);
  const [best, setBest] = useState<BestRecord | null>(() => readBest());
  const [isNewBest, setIsNewBest] = useState(false);
  const [coach, setCoach] = useState<CoachState>({ loading: false, data: null, error: null });
  const [board, setBoard] = useState<BoardState>(EMPTY_BOARD);
  const [deskName, setDeskName] = useState<string>(() => readDeskName());
  const deskNameRef = useRef(deskName);
  deskNameRef.current = deskName;

  const refreshStats = useCallback(() => {
    api
      .getStats()
      .then(setStats)
      .catch(() => {});
  }, []);

  // Posts the finished shift to today's board. With `cred` it renames the same entry instead
  // of adding a second one. If the post fails, the read-only board is still loaded.
  const submitBoard = useCallback((cur: ShiftState, rawName: string, cred: { id: string; token: string } | null): void => {
    const shiftNo = cur.shiftNo;
    const stillOnThisShift = () => stateRef.current.screen === 'results' && stateRef.current.shiftNo === shiftNo;
    const score = cur.finalScore ?? cur.score;
    const called = cur.results.filter((r) => r.called !== null).length;
    const correct = cur.results.filter((r) => r.correct === true).length;
    const pins = cur.results.filter((r) => r.correct && r.pinnedDecisive).length;
    setBoard((b) => ({ ...b, loading: true, error: null }));
    api
      .postLeaderboard({ score, called, correct, pins, name: rawName, ...(cred ? { id: cred.id, token: cred.token } : {}) })
      .then((res) => {
        if (!stillOnThisShift()) return;
        boardCredRef.current = { id: res.entry.id, token: res.token };
        setBoard({
          loading: false,
          entries: res.entries,
          total: res.total,
          placement: res.placement,
          myId: res.entry.id,
          error: null,
          posted: true,
        });
      })
      .catch((err: unknown) => {
        if (!stillOnThisShift()) return;
        const message = err instanceof Error ? err.message : 'Board unavailable';
        api
          .getLeaderboard()
          .then((view) => {
            if (!stillOnThisShift()) return;
            setBoard((b) => ({ ...b, loading: false, entries: view.entries, total: view.total, error: message, posted: b.posted }));
          })
          .catch(() => {
            if (!stillOnThisShift()) return;
            setBoard((b) => ({ ...b, loading: false, error: message, posted: b.posted }));
          });
      });
  }, []);

  // Persist the AI-desk preference.
  useEffect(() => {
    try {
      window.localStorage.setItem(LS_AI, state.aiMode ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [state.aiMode]);

  // Shift clock.
  useEffect(() => {
    if (state.screen !== 'shift' || state.reveal || state.paused) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      // Clamp: a background tab comes back with a huge dt, which should not burn the clock.
      if (dt > 0) dispatch({ type: 'TICK', dt: Math.min(dt, 0.25) });
    }, 100);
    return () => window.clearInterval(id);
  }, [state.screen, state.reveal, state.paused]);

  // Clock hit zero while a pitch is still open.
  useEffect(() => {
    if (state.screen === 'shift' && !state.reveal && state.timerLeft <= 0) {
      dispatch({ type: 'TIMEOUT' });
    }
  }, [state.screen, state.reveal, state.timerLeft]);

  // The AI desk: verified pool first, otherwise generate -> fill -> blind verify. Prefetches
  // ahead of the player, so fresh AI cases replace bank slots before they are reached.
  const runPipeline = useCallback(async (token: number, deck: GameCase[]) => {
    const used = new Set(deck.map((c) => c.id));
    const counts: Record<VerdictLabel, number> = {
      LARP: deck.filter((c) => c.verdict === 'LARP').length,
      LEGIT: deck.filter((c) => c.verdict === 'LEGIT').length,
    };
    const pickWant = (): VerdictLabel => {
      if (counts.LARP > counts.LEGIT) return 'LEGIT';
      if (counts.LEGIT > counts.LARP) return 'LARP';
      return Math.random() < 0.5 ? 'LARP' : 'LEGIT';
    };

    let slot = 1;
    let bad = 0;
    while (tokenRef.current === token && bad < 3) {
      const before = stateRef.current;
      if (before.screen === 'results') break;
      const targetBefore = Math.max(slot, before.index + 1, 1);
      if (before.screen === 'shift' && targetBefore >= before.deck.length) break;
      try {
        setActivity('pool');
        const pooled = await api.getPoolCase([...used]);
        if (tokenRef.current !== token) break;
        let next: GameCase | null = pooled;
        if (next) {
          setActivity('idle');
        } else {
          const want = pickWant();
          setActivity('writing');
          const gen = await api.generateCase(want);
          if (tokenRef.current !== token) break;
          setActivity('filling');
          const filled = await api.fillCase(gen.draftId);
          if (tokenRef.current !== token) break;
          setActivity('verifying');
          const verified = await api.verifyCase(gen.draftId);
          if (tokenRef.current !== token) break;
          setActivity('idle');
          if (!verified.verified || !verified.case) {
            bad += 1;
            continue;
          }
          next = verified.case;
        }
        if (!next || used.has(next.id)) {
          bad += 1;
          continue;
        }
        const cur = stateRef.current;
        if (tokenRef.current !== token || cur.screen !== 'shift') break;
        // Never show two ventures with the same name in one shift: burn the duplicate and try again.
        if (cur.deck.some((d) => d.venture.name.toLowerCase() === next!.venture.name.toLowerCase())) {
          used.add(next.id);
          continue;
        }
        const target = Math.max(slot, cur.index + 1, 1);
        if (target >= cur.deck.length) break;
        used.add(next.id);
        seenRef.current.add(next.id);
        counts[next.verdict] += 1;
        dispatch({ type: 'REPLACE_CASE', slot: target, case: next });
        slot = target + 1;
        bad = 0;
      } catch {
        if (tokenRef.current !== token) break;
        bad += 1;
      }
    }
    if (tokenRef.current === token) setActivity('idle');
  }, []);

  // Panel lines: prefetch as soon as a case reaches the desk.
  useEffect(() => {
    if (state.screen !== 'shift') return;
    const c = state.deck[state.index];
    if (!c) return;
    if (state.panels[c.id] || panelRequestedRef.current.has(c.id)) return;
    panelRequestedRef.current.add(c.id);
    dispatch({
      type: 'PANEL',
      caseId: c.id,
      data: { advocate: { model: '', line: '' }, skeptic: { model: '', line: '' }, generated: false, loading: true },
    });
    api
      .getPanel(c.id)
      .then((res) => dispatch({ type: 'PANEL', caseId: c.id, data: { ...res, loading: false } }))
      .catch(() =>
        dispatch({
          type: 'PANEL',
          caseId: c.id,
          data: { advocate: fallbackLine(c, 'advocate'), skeptic: fallbackLine(c, 'skeptic'), generated: false, loading: false },
        }),
      );
  }, [state.screen, state.index, state.deck, state.panels]);

  // Shift end: coach debrief, stats, personal best. Stats refresh when back in the lobby.
  useEffect(() => {
    if (state.screen === 'results' && state.finalScore !== null && recordedShiftRef.current !== state.shiftNo) {
      recordedShiftRef.current = state.shiftNo;
      const cur = stateRef.current;
      const payload = buildCoachRequest(cur);
      const coachShift = state.shiftNo;
      setCoach({ loading: true, data: null, error: null });
      api
        .getCoach(payload)
        .then((data) => {
          if (stateRef.current.screen !== 'results' || stateRef.current.shiftNo !== coachShift) return;
          setCoach({ loading: false, data, error: null });
        })
        .catch((err: unknown) => {
          if (stateRef.current.screen !== 'results' || stateRef.current.shiftNo !== coachShift) return;
          setCoach({ loading: false, data: null, error: err instanceof Error ? err.message : 'Coach unavailable' });
        });
      void api.postStats('shift').catch(() => {});
      boardCredRef.current = null;
      setBoard({ ...EMPTY_BOARD, loading: true });
      submitBoard(cur, deskNameRef.current, null);
      const prev = readBest();
      const score = cur.finalScore ?? cur.score;
      if (!prev || score > prev.score) {
        const next: BestRecord = { score, rank: rankForScore(score), at: Date.now() };
        try {
          window.localStorage.setItem(LS_BEST, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        setBest(next);
        setIsNewBest(true);
      } else {
        setIsNewBest(false);
      }
    } else if (state.screen === 'lobby') {
      refreshStats();
    }
  }, [state.screen, state.shiftNo, state.finalScore, refreshStats, submitBoard]);

  const startShift = useCallback(() => {
    const token = ++tokenRef.current;
    const deck = buildBankDeck(seenRef.current);
    deck.forEach((c) => seenRef.current.add(c.id));
    const shiftNo = ++shiftCounterRef.current;
    const aiMode = stateRef.current.aiMode;
    setCoach({ loading: false, data: null, error: null });
    setBoard(EMPTY_BOARD);
    boardCredRef.current = null;
    dispatch({ type: 'START', deck, aiMode, shiftNo });
    if (aiMode) {
      window.setTimeout(() => {
        if (tokenRef.current === token) void runPipeline(token, deck);
      }, 30);
    }
  }, [runPipeline]);

  const flip = useCallback((id: string) => {
    const cur = stateRef.current;
    if (cur.screen !== 'shift' || cur.reveal || cur.paused) return;
    if (!cur.flipped.includes(id)) dispatch({ type: 'FLIP', id });
  }, []);

  const pin = useCallback((id: string) => {
    const cur = stateRef.current;
    if (cur.screen !== 'shift' || cur.reveal || cur.paused) return;
    if (!cur.flipped.includes(id)) return;
    dispatch({ type: 'PIN', id });
  }, []);

  const setWager = useCallback((value: Wager) => {
    const cur = stateRef.current;
    if (cur.screen !== 'shift' || cur.reveal || cur.paused) return;
    dispatch({ type: 'WAGER', value });
  }, []);

  const call = useCallback((called: VerdictLabel) => {
    const cur = stateRef.current;
    if (cur.screen !== 'shift' || cur.reveal || cur.paused || cur.timerLeft <= 0) return;
    dispatch({ type: 'CALL', called });
    void api.postStats('call').catch(() => {});
  }, []);

  const next = useCallback(() => dispatch({ type: 'NEXT' }), []);
  const setPaused = useCallback((value: boolean) => dispatch({ type: 'PAUSE', value }), []);
  const finishEarly = useCallback(() => dispatch({ type: 'FINISH_EARLY' }), []);
  const toggleAi = useCallback(() => dispatch({ type: 'TOGGLE_AI' }), []);
  const toLobby = useCallback(() => {
    tokenRef.current += 1;
    setActivity('idle');
    dispatch({ type: 'LOBBY' });
  }, []);

  const retryBoard = useCallback(() => {
    const cur = stateRef.current;
    if (cur.screen !== 'results') return;
    submitBoard(cur, deskNameRef.current, boardCredRef.current);
  }, [submitBoard]);

  const saveDeskName = useCallback(
    (name: string) => {
      const clean = cleanName(name);
      writeDeskName(clean);
      setDeskName(clean);
      const cur = stateRef.current;
      if (cur.screen !== 'results') return;
      submitBoard(cur, clean, boardCredRef.current);
    },
    [submitBoard],
  );

  return {
    state,
    activity,
    stats,
    best,
    isNewBest,
    coach,
    board,
    deskName,
    startShift,
    flip,
    pin,
    setWager,
    call,
    next,
    setPaused,
    finishEarly,
    toggleAi,
    toLobby,
    retryBoard,
    saveDeskName,
  };
}

export type Game = ReturnType<typeof useShift>;
