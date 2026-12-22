import { useEffect, useState } from 'react';
import type { Game } from '../lib/useShift';
import { buildCoachRequest } from '../lib/useShift';
import { rankForScore, type CoachRequest, type CoachResult } from '../../shared/types';
import { sound } from '../lib/sound';
import { IconArrowRight, IconCopy, IconExternal, IconInfo, IconRefresh } from './icons';

interface Props {
  game: Game;
  onHowTo: () => void;
}

const REPO_URL = 'https://github.com/HamzaShaikh-source/larp-or-legit';

function localDebrief(req: CoachRequest): CoachResult {
  const { correct, called, total, decisivePins, secondsLeft } = req;
  const ratio = called > 0 ? correct / called : 0;
  if (total > 0 && correct === total) {
    return {
      title: 'Clean sweep',
      verdict: `You called all ${total} pitches right and pinned ${decisivePins} smoking gun${decisivePins === 1 ? '' : 's'}. That is receipt-first reading, not vibes.`,
      tip: 'Run it back and push conviction to 3× once you have opened the independent records.',
      model: 'Desk fallback (coach offline)',
    };
  }
  if (ratio >= 0.75) {
    return {
      title: 'Sharp eye',
      verdict: `${correct} of ${called} calls landed and ${secondsLeft}s were left on the clock. You checked the record before you called it, and it shows.`,
      tip: `Pin the smoking gun every time — +60 per right call adds up fast.`,
      model: 'Desk fallback (coach offline)',
    };
  }
  if (ratio >= 0.5) {
    return {
      title: 'Half receipts, half vibes',
      verdict: `${correct} of ${called} calls landed. When you opened the independent records first, you were right; when the pitch sounded good, it got you.`,
      tip: 'Open one independent record before anything self-reported. Then decide.',
      model: 'Desk fallback (coach offline)',
    };
  }
  return {
    title: 'The pitch got you',
    verdict: `${correct} of ${called} calls landed. Confident copy is doing the work on you — cropped screenshots and README badges are not receipts.`,
    tip: 'Look for the API, registry, bank or store listing first. Ignore the landing page.',
    model: 'Desk fallback (coach offline)',
  };
}

function useCountUp(target: number, duration = 700): number {
  const [value, setValue] = useState(target);
  useEffect(() => {
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || target <= 0) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    setValue(0);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

function buildShareText(game: Game): string {
  const { state } = game;
  const results = state.results;
  const finalScore = state.finalScore ?? 0;
  const correct = results.filter((r) => r.correct === true).length;
  const pins = results.filter((r) => r.correct && r.pinnedDecisive).length;
  const squares = results.map((r) => (r.correct === true ? '🟩' : r.called !== null ? '🟥' : '⬜')).join('');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return [
    `LARP OR LEGIT — shift report ${squares}`,
    `🧾 ${correct}/${results.length} called · 📌 ${pins} smoking gun${pins === 1 ? '' : 's'} pinned · ⏱ ${Math.round(state.timerLeft)}s left`,
    `🏅 ${finalScore.toLocaleString()} pts — ${rankForScore(finalScore)}`,
    `Can you tell receipts from rhetoric? ${origin}`,
  ].join('\n');
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy path */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function Results({ game, onHowTo }: Props) {
  const { state, coach, best, isNewBest } = game;
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (state.timedOut) sound.timeout();
  }, [state.timedOut]);

  const results = state.results;
  const finalScore = state.finalScore ?? 0;
  const shownScore = useCountUp(finalScore);
  const rank = rankForScore(finalScore);
  const correct = results.filter((r) => r.correct === true).length;
  const called = results.filter((r) => r.called !== null).length;
  const pins = results.filter((r) => r.correct && r.pinnedDecisive).length;
  const wagersWon = results.filter((r) => r.correct === true).reduce((sum, r) => sum + r.wager, 0);
  const ratio = called > 0 ? correct / called : 0;

  const coverage = results.length > 0 ? called / results.length : 0;
  const headline =
    results.length > 0 && correct === results.length
      ? 'Clean sweep.'
      : ratio >= 0.75 && correct >= results.length - 1
        ? 'Sharp eye.'
        : ratio >= 0.5 && coverage >= 0.66
          ? 'Half receipts, half vibes.'
          : ratio >= 0.5
            ? state.timedOut
              ? 'The clock won.'
              : 'Right calls, too few of them.'
            : coverage < 0.5
              ? 'Left too many pitches unread.'
              : 'The pitches got you.';

  const fallbackReq = buildCoachRequest(state);
  const debrief = coach.data ?? localDebrief(fallbackReq);

  const onAgain = () => {
    sound.start();
    game.startShift();
  };

  const onCopy = async () => {
    sound.click();
    const ok = await copyText(buildShareText(game));
    setCopied(ok ? 'copied' : 'failed');
    window.setTimeout(() => setCopied('idle'), 2200);
  };

  return (
    <div className="results">
      <header className="results-head">
        <div className="results-title">
          <p className="kicker">{state.timedOut ? 'SHIFT REPORT · CLOCK HIT ZERO' : 'SHIFT REPORT · ALL PITCHES CALLED'}</p>
          <h1>{headline}</h1>
          <p className="results-sub">
            {called} of {results.length} pitches called · {correct} right · {pins} smoking gun{pins === 1 ? '' : 's'} pinned
            {state.endBonus > 0 ? ` · +${state.endBonus} time bonus` : ''}
          </p>
          {isNewBest ? (
            <span className="best-pill">★ New personal best</span>
          ) : best ? (
            <span className="best-pill soft">Personal best · {best.score.toLocaleString()} pts · {best.rank}</span>
          ) : null}
        </div>
        <div className="rank-stamp" aria-label={`Rank: ${rank}`}>
          <span>YOUR RANK</span>
          <strong>{rank}</strong>
        </div>
      </header>

      <div className="score-row">
        <section className="score-card" aria-label="Score breakdown">
          <div>
            <span className="score-kicker">FINAL SCORE</span>
            <div className="final-num">{shownScore.toLocaleString()}</div>
          </div>
          <div className="chips">
            <span className="chip">
              Calls {correct}/{results.length}
            </span>
            <span className="chip">Conviction won {wagersWon}×</span>
            <span className="chip">Smoking guns {pins}</span>
            <span className="chip">Time bonus +{state.endBonus}</span>
            <span className="chip">Time left {Math.round(state.timerLeft)}s</span>
          </div>
          <div className="result-squares" aria-hidden="true">
            {results.map((r, i) => (
              <span
                key={`${r.case.id}-${i}`}
                className={`result-square ${r.correct === true ? 'correct' : r.called !== null ? 'wrong' : 'missed'}`}
              >
                {r.correct === true ? '✓' : r.called !== null ? '✗' : '–'}
              </span>
            ))}
          </div>
        </section>

        <section className="coach-card" aria-live="polite" aria-label="AI coach debrief">
          <div className="coach-top">
            <span className="section-label">AI COACH DEBRIEF</span>
            {coach.loading ? (
              <span className="model-tag">reading your tape…</span>
            ) : (
              <span className="model-tag" title={debrief.model}>
                {debrief.model}
              </span>
            )}
          </div>
          {coach.loading ? (
            <div className="reaction-line-loading big" aria-label="Coach is writing your debrief">
              <span />
              <span />
              <span />
            </div>
          ) : (
            <>
              <h3 className="coach-title">{debrief.title}</h3>
              <blockquote className="quote">“{debrief.verdict}”</blockquote>
              <p className="coach-tip">
                <strong>Next shift:</strong> {debrief.tip}
              </p>
              {!coach.data && coach.error && <span className="coach-offline">Coach offline: {coach.error}</span>}
            </>
          )}
        </section>
      </div>

      <section className="call-log" aria-label="Every call reviewed">
        <div className="call-log-head">
          <h3 className="section-label">EVERY CALL, REVIEWED</h3>
          <span className="call-log-note">The receipts you missed are the ones to remember.</span>
        </div>
        {results.map((e, i) => (
          <div className="call-row" key={`${e.case.id}-${i}`}>
            <span className={`mark ${e.correct === true ? 'correct' : e.called !== null ? 'wrong' : 'missed'}`}>
              {e.correct === true ? '✓' : e.called !== null ? '✗' : '–'}
            </span>
            <div className="call-venture">
              <strong>{e.case.venture.name}</strong>
              <span>
                {e.case.founder.name} · {e.case.venture.category}
              </span>
            </div>
            <div className="call-detail">
              <span>
                {e.called === null ? (
                  <>
                    Uncalled — the clock ran out · truth <strong>{e.case.verdict}</strong>
                  </>
                ) : e.correct ? (
                  <>
                    Called <strong>{e.called}</strong> · truth <strong>{e.case.verdict}</strong> · {e.wager}× conviction
                    {e.pinnedDecisive ? ' · pinned the smoking gun' : ''}
                  </>
                ) : (
                  <>
                    Called <strong>{e.called}</strong> · truth <strong>{e.case.verdict}</strong> · {e.wager}× conviction
                  </>
                )}
              </span>
              <span className="call-why">{e.case.verdictWhy}</span>
            </div>
            <span className={`call-delta ${e.delta > 0 ? 'plus' : e.delta < 0 ? 'minus' : 'zero'}`}>
              {e.delta > 0 ? `+${e.delta}` : e.delta < 0 ? `−${Math.abs(e.delta)}` : '—'}
            </span>
          </div>
        ))}
      </section>

      <div className="results-actions">
        <button type="button" className="btn btn-primary btn-big" onClick={onAgain}>
          <IconRefresh width={18} height={18} /> Run it back <IconArrowRight />
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCopy}>
          <IconCopy width={18} height={18} /> {copied === 'copied' ? 'Copied ✓' : copied === 'failed' ? 'Copy failed' : 'Copy result'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onHowTo}>
          <IconInfo width={18} height={18} /> How it works
        </button>
        <button
          type="button"
          className="btn btn-text"
          onClick={() => {
            sound.click();
            game.toLobby();
          }}
        >
          Back to lobby
        </button>
        <a className="btn btn-text" href={REPO_URL} target="_blank" rel="noreferrer">
          GitHub <IconExternal width={16} height={16} />
        </a>
      </div>
      <p className="fineprint">
        Every AI case that reached your desk passed the deterministic solver and a blind verifier on a different model.
        Founders, ventures and receipts are fictional. Run it back for fresh AI pitches, or check the desk ledger in the
        lobby for how many drafts were sent back today.
      </p>
    </div>
  );
}
