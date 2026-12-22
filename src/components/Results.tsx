import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import type { Game } from '../lib/useShift';
import { buildCoachRequest } from '../lib/useShift';
import { rankForScore, type CoachRequest, type CoachResult } from '../../shared/types';
import { NAME_MAX } from '../../shared/leaderboard';
import { sound } from '../lib/sound';
import { IconArrowRight, IconCopy, IconExternal, IconInfo, IconReceipt, IconRefresh } from './icons';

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

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function useCountUp(target: number, duration = 700): number {
  // Start at 0 (or at the target for reduced motion) so the final score never flashes first.
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  useEffect(() => {
    if (prefersReducedMotion() || target <= 0) {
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
  const squares = results
    .map((r) => (r.correct === true ? (r.pinnedDecisive ? '🟩📌' : '🟩') : r.called !== null ? '🟥' : '⬜'))
    .join(' ');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return [
    'LARP or LEGIT — Shift Report',
    `🏅 ${rankForScore(finalScore)} · ${finalScore.toLocaleString()} pts · ⏱ ${Math.round(state.timerLeft)}s left`,
    squares,
    `🧾 ${correct}/${results.length} called · 📌 ${pins} smoking gun${pins === 1 ? '' : 's'} pinned`,
    `Can you tell receipts from rhetoric? ${origin}`,
  ].join('\n');
}

/** Draws the shift report onto a 1080×1350 paper card and downloads it as a PNG. */
function downloadReceipt(game: Game): boolean {
  const { state } = game;
  const results = state.results;
  const finalScore = state.finalScore ?? 0;
  const correct = results.filter((r) => r.correct === true).length;
  const pins = results.filter((r) => r.correct && r.pinnedDecisive).length;
  const rank = rankForScore(finalScore);
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return false;
  const ink = '#17130e';
  const verm = '#c63c1d';
  const green = '#17694a';
  const gold = '#e3a21b';
  const mono = 'ui-monospace, Menlo, Consolas, monospace';
  const serif = 'Georgia, "Times New Roman", serif';

  g.fillStyle = '#f2ead9';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ink;
  g.lineWidth = 10;
  g.strokeRect(32, 32, W - 64, H - 64);
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(80, 245);
  g.lineTo(W - 80, 245);
  g.stroke();

  g.fillStyle = ink;
  g.font = `900 34px ${mono}`;
  g.fillText('LARP OR LEGIT', 80, 150);
  g.font = `700 26px ${mono}`;
  g.fillStyle = '#6b5f52';
  g.textAlign = 'right';
  g.fillText('SHIFT REPORT', W - 80, 150);
  g.textAlign = 'left';

  g.fillStyle = ink;
  g.font = `700 26px ${mono}`;
  g.fillText('YOUR RANK', 80, 325);
  let rankSize = 118;
  g.font = `italic 400 ${rankSize}px ${serif}`;
  while (g.measureText(rank).width > W - 160 && rankSize > 52) {
    rankSize -= 4;
    g.font = `italic 400 ${rankSize}px ${serif}`;
  }
  g.fillStyle = ink;
  g.fillText(rank, 76, 445);

  g.fillStyle = verm;
  const scoreText = finalScore.toLocaleString();
  let scoreSize = 200;
  g.font = `900 ${scoreSize}px ${mono}`;
  while (g.measureText(scoreText).width > W - 150 && scoreSize > 96) {
    scoreSize -= 8;
    g.font = `900 ${scoreSize}px ${mono}`;
  }
  g.fillText(scoreText, 72, 700);
  g.fillStyle = '#6b5f52';
  g.font = `800 34px ${mono}`;
  g.fillText('POINTS', 82, 760);

  const n = Math.max(results.length, 1);
  const cell = Math.min(120, Math.floor((W - 160) / n));
  results.forEach((r, i) => {
    const x = 80 + i * cell;
    const y = 830;
    const ok = r.correct === true;
    const missed = r.called === null;
    g.fillStyle = ok ? green : missed ? '#d6c9b4' : verm;
    g.fillRect(x, y, cell - 16, cell - 16);
    if (r.correct && r.pinnedDecisive) {
      g.fillStyle = gold;
      g.beginPath();
      g.arc(x + cell - 28, y + 8, 13, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 3;
      g.stroke();
    }
    g.fillStyle = ok || !missed ? '#fffdf6' : ink;
    g.font = `900 46px ${mono}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(ok ? '✓' : missed ? '–' : '✗', x + (cell - 16) / 2, y + (cell - 16) / 2 + 2);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
  });

  g.fillStyle = ink;
  g.font = `700 34px ${mono}`;
  g.fillText(`${correct} of ${results.length} calls right`, 80, 985);
  g.fillText(`${pins} smoking gun${pins === 1 ? '' : 's'} pinned`, 80, 1040);
  g.fillText(`${Math.round(state.timerLeft)}s left on the 2:30 clock`, 80, 1095);

  g.strokeStyle = ink;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(80, 1160);
  g.lineTo(W - 80, 1160);
  g.stroke();
  g.font = `700 30px ${mono}`;
  g.fillStyle = verm;
  g.fillText('READ THE RECORD. CALL IT BEFORE 6 PM.', 80, 1220);
  g.fillStyle = ink;
  g.fillText('larp-or-legit.netlify.app', 80, 1272);

  try {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'larp-or-legit-shift.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}

function PaperBurst() {
  const colors = ['#c63c1d', '#17694a', '#e3a21b', '#17130e'];
  // Built once: score count-up re-renders the results screen every frame for ~700ms.
  const pieces = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: ((i * 13) % 20) / 100,
        dur: 1.7 + ((i * 7) % 10) / 10,
        drift: ((i * 29) % 160) - 80,
        rot: ((i * 53) % 720) - 360,
        w: 6 + (i % 3) * 2,
        h: 10 + (i % 4) * 3,
        color: colors[i % colors.length],
      })),
    [],
  );
  return (
    <div className="paper-burst" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={
            {
              left: `${p.left}%`,
              background: p.color,
              width: p.w,
              height: p.h,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.dur}s`,
              '--drift': `${p.drift}px`,
              '--rot': `${p.rot}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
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
  const { state, coach, best, isNewBest, board, deskName, retryBoard, saveDeskName } = game;
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [saved, setSaved] = useState<'idle' | 'saved' | 'failed'>('idle');
  const [nameInput, setNameInput] = useState(deskName);
  const [nameSaved, setNameSaved] = useState(false);

  useEffect(() => {
    if (state.timedOut) sound.timeout();
  }, [state.timedOut]);

  useEffect(() => {
    setNameInput(deskName);
  }, [deskName]);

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

  const onSavePng = () => {
    sound.click();
    const ok = downloadReceipt(game);
    setSaved(ok ? 'saved' : 'failed');
    window.setTimeout(() => setSaved('idle'), 2200);
  };

  const onSaveName = (e: FormEvent) => {
    e.preventDefault();
    sound.click();
    saveDeskName(nameInput);
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 2000);
  };

  return (
    <div className="results">
      {finalScore >= 1600 && <PaperBurst />}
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

      <section className="board-card" aria-label="Today's leaderboard">
        <div className="board-head">
          <div>
            <h3 className="section-label">TODAY&apos;S LEADERBOARD · TOP 10</h3>
            <p className="board-note">Same desk, same day. Every finished shift posts its score.</p>
          </div>
          {board.posted && board.placement !== null ? (
            <span className="board-place">
              You placed #{board.placement}
              {board.total > 1 ? ` of ${board.total}` : ''} today
            </span>
          ) : null}
        </div>

        {board.loading && board.entries.length === 0 ? (
          <div className="reaction-line-loading big" aria-label="Loading today's leaderboard">
            <span />
            <span />
            <span />
          </div>
        ) : board.entries.length === 0 ? (
          <p className="board-empty">
            {board.error ? 'The board could not be reached.' : 'No scores yet today. Yours can be the first.'}
          </p>
        ) : (
          <ol className="board-list">
            {board.entries.map((e, i) => (
              <li key={e.id} className={`board-row${e.id === board.myId ? ' you' : ''}`}>
                <span className="board-pos">{i + 1}</span>
                <span className="board-name">
                  {e.name}
                  {e.id === board.myId ? <em>you</em> : null}
                </span>
                <span className="board-rank">{e.rank}</span>
                <span className="board-meta">
                  {e.correct}/{e.called} right · {e.pins} pin{e.pins === 1 ? '' : 's'}
                </span>
                <span className="board-score">{e.score.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="board-foot">
          <form className="board-name-form" onSubmit={onSaveName}>
            <label htmlFor="board-name">Shown as</label>
            <input
              id="board-name"
              name="board-name"
              type="text"
              maxLength={NAME_MAX}
              autoComplete="off"
              spellCheck={false}
              placeholder="Anonymous"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
            <button type="submit" className="btn btn-ghost board-save" disabled={board.loading}>
              {nameSaved ? 'Name saved ✓' : board.posted ? 'Rename on board' : 'Post my score'}
            </button>
          </form>
          {board.error ? (
            <span className="board-error" role="status">
              {board.error}{' '}
              <button type="button" className="btn btn-text board-retry" onClick={retryBoard}>
                Retry
              </button>
            </span>
          ) : null}
        </div>
      </section>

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
          <IconCopy width={18} height={18} /> {copied === 'copied' ? 'Receipt copied ✓' : copied === 'failed' ? 'Copy failed' : 'Copy shift receipt'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onSavePng}>
          <IconReceipt width={18} height={18} /> {saved === 'saved' ? 'Receipt saved ✓' : saved === 'failed' ? 'Save failed' : 'Download receipt PNG'}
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
