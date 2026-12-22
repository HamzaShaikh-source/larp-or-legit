import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Game, DeskActivity } from '../lib/useShift';
import { fallbackLine } from '../lib/useShift';
import type { GameCase, GameReceipt, PanelLine, VerdictLabel, Wager } from '../../shared/types';
import { GAME_CONFIG, WAGER_OPTIONS } from '../../shared/types';
import { scoreCall } from '../../shared/gameLogic';
import { sound } from '../lib/sound';
import {
  IconCheck,
  IconClock,
  IconInfo,
  IconPause,
  IconPlay,
  IconReceipt,
  IconSoundOff,
  IconSoundOn,
  IconSpark,
  IconX,
} from './icons';
import { RevealSheet } from './Reveal';

interface Props {
  game: Game;
  muted: boolean;
  onToggleSound: () => void;
}

const ACTIVITY_TEXT: Record<Exclude<DeskActivity, 'idle'>, string> = {
  pool: 'Pitch desk: checking the verified pool…',
  writing: 'Pitch desk: writing a fresh pitch — generator deepseek-v4.1-flash:free…',
  filling: 'Pitch desk: writing the receipt bodies — prop desk…',
  verifying: 'Pitch desk: blind verifier deepseek-v4-flash:free is checking the case…',
};

interface Ticker {
  key: number;
  target: 'card' | 'clock';
  receipt?: string;
  text: string;
  kind: 'cost' | 'back';
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function PanelCard({ role, line, loading }: { role: 'advocate' | 'skeptic'; line: PanelLine | null; loading: boolean }) {
  return (
    <div className={`reaction-card ${role}`}>
      <div className="reaction-top">
        <span className="role">{role === 'advocate' ? 'ADVOCATE' : 'SKEPTIC'}</span>
        {line && (
          <span className="model-tag" title={line.model}>
            {line.model}
          </span>
        )}
      </div>
      {loading || !line ? (
        <div className="reaction-line-loading" aria-label="Panel line loading">
          <span />
          <span />
        </div>
      ) : (
        <p className="reaction-line" key={line.line}>
          “{line.line}”
        </p>
      )}
    </div>
  );
}

function ReceiptCard({
  r,
  cost,
  flipped,
  pinned,
  revealed,
  decisive,
  onFlip,
  onPin,
}: {
  r: GameReceipt;
  cost: number;
  flipped: boolean;
  pinned: boolean;
  revealed: boolean;
  decisive: boolean;
  onFlip: () => void;
  onPin: () => void;
}) {
  if (!flipped) {
    return (
      <div className="receipt locked">
        <button
          type="button"
          className="receipt-flip"
          onClick={onFlip}
          disabled={revealed}
          aria-label={`Flip exhibit ${r.id}: ${r.label}. Costs ${cost} seconds.`}
        >
          <span className="exhibit-row">
            <span className="exhibit">EXHIBIT {r.id}</span>
            <span className="receipt-cost">−{cost}s</span>
          </span>
          <span className="locked-body">
            <IconReceipt width={19} height={19} /> Flip the receipt
          </span>
          <span className="locked-sub">On file: {r.label.toLowerCase()} · click to open</span>
        </button>
      </div>
    );
  }

  return (
    <article
      className={`receipt flipped weight-${r.weight} ${pinned ? 'pinned' : ''} ${decisive ? 'decisive' : ''} ${
        revealed ? 'revealed' : ''
      }`}
    >
      <span className="exhibit-row">
        <span className="exhibit">EXHIBIT {r.id}</span>
        <span className={`weight-tag ${r.weight}`}>{r.weight === 'hard' ? 'INDEPENDENT RECORD' : 'SELF-REPORTED'}</span>
      </span>
      <span className="receipt-source">{r.sourceLabel}</span>
      <span className="receipt-label">{r.label}</span>
      <span className="receipt-artifact">{r.artifact}</span>
      <span className="receipt-snippet">{r.snippet}</span>
      {revealed ? (
        <span className="receipt-verdict-row">
          {decisive ? (
            <span className="vtag decisive">
              {r.polarity === 'contradicts' ? 'SMOKING GUN · CONTRADICTS THE PITCH' : 'SMOKING GUN · PROVES THE CLAIM'}
            </span>
          ) : r.weight === 'hard' ? (
            <span className="vtag context">CONTEXT · NOT DECISIVE</span>
          ) : (
            <span className="vtag soft">SELF-REPORTED · NOT PROOF</span>
          )}
          {pinned && <span className="vtag picked">YOUR PICK</span>}
        </span>
      ) : (
        <button type="button" className={`pin-btn ${pinned ? 'active' : ''}`} onClick={onPin} aria-pressed={pinned}>
          {pinned ? 'Pinned as the smoking gun' : 'Pin as the smoking gun'}
        </button>
      )}
    </article>
  );
}

export function Shift({ game, muted, onToggleSound }: Props) {
  const { state, activity } = game;
  const c = state.deck[state.index];
  const reveal = state.reveal;
  const panel = c ? state.panels[c.id] : undefined;
  const lastTickRef = useRef<number>(-1);
  const tickerIdRef = useRef(0);
  const [tickers, setTickers] = useState<Ticker[]>([]);

  const seconds = Math.max(0, Math.ceil(state.timerLeft));
  const danger = state.timerLeft <= 10;
  const warn = state.timerLeft <= 30 && !danger;

  const spawnTicker = (t: Omit<Ticker, 'key'>) => {
    const key = ++tickerIdRef.current;
    setTickers((list) => [...list, { ...t, key }]);
    window.setTimeout(() => setTickers((list) => list.filter((x) => x.key !== key)), 800);
  };

  // Low-clock ticks.
  useEffect(() => {
    if (state.reveal || state.paused || state.screen !== 'shift') return;
    if (seconds <= 10 && seconds > 0 && lastTickRef.current !== seconds) {
      lastTickRef.current = seconds;
      sound.tick();
    }
  }, [seconds, state.reveal, state.paused, state.screen]);

  const doFlip = (r: GameReceipt) => {
    if (!c || state.reveal || state.paused || state.flipped.includes(r.id) || state.timerLeft <= 0) return;
    sound.flip();
    spawnTicker({ target: 'card', receipt: r.id, text: `−${GAME_CONFIG.receiptCostSeconds}s`, kind: 'cost' });
    game.flip(r.id);
  };

  const doPin = (id: string) => {
    if (state.reveal || state.paused) return;
    sound.pin();
    game.pin(id);
  };

  const doWager = (w: Wager) => {
    if (state.reveal || state.paused) return;
    sound.wager();
    game.setWager(w);
  };

  const doCall = (called: VerdictLabel) => {
    if (!c || state.reveal || state.paused || state.timerLeft <= 0) return;
    const correct = called === c.verdict;
    sound.stamp();
    if (correct) {
      const gained = Math.round(Math.min(GAME_CONFIG.shiftSeconds, state.timerLeft + GAME_CONFIG.correctTimeBackSeconds) - state.timerLeft);
      if (gained > 0) spawnTicker({ target: 'clock', text: `+${gained}s`, kind: 'back' });
      sound.correct();
    } else {
      sound.wrong();
    }
    game.call(called);
  };

  // Keyboard: 1/2/3 wager, L = LEGIT, P = LARP, Esc = pause/resume, Enter = next pitch on reveal.
  // A ref carries the latest state and handlers, so the listener attaches once per mount
  // instead of on every 100ms clock tick.
  const keyRef = useRef({ reveal: state.reveal, paused: state.paused, next: game.next, setPaused: game.setPaused, doWager, doCall });
  keyRef.current = { reveal: state.reveal, paused: state.paused, next: game.next, setPaused: game.setPaused, doWager, doCall };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      ) {
        return;
      }
      const keys = keyRef.current;
      if (keys.paused) {
        if (e.key === 'Escape') {
          e.preventDefault();
          keys.setPaused(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        keys.setPaused(true);
        return;
      }
      if (keys.reveal) {
        // Enter on a focused control (audit summary, button, link) belongs to that control.
        if (e.key === 'Enter' && !(target && target.closest('summary, button, a, [role="button"], details'))) {
          e.preventDefault();
          keys.next();
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === '1') keys.doWager(1);
      else if (k === '2') keys.doWager(2);
      else if (k === '3') keys.doWager(3);
      else if (k === 'l') keys.doCall('LEGIT');
      else if (k === 'p') keys.doCall('LARP');
      if (k === '1' || k === '2' || k === '3' || k === 'l' || k === 'p') {
        const el = document.querySelector<HTMLElement>(`.tray [data-key="${k}"]`);
        if (el) {
          el.classList.add('is-pressed');
          window.setTimeout(() => el.classList.remove('is-pressed'), 130);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!c) return null;

  let streak = 0;
  for (let i = state.results.length - 1; i >= 0; i -= 1) {
    if (state.results[i].correct === true) streak += 1;
    else break;
  }

  const panelLoading = !panel || panel.loading === true;
  const adv = panel && panel.advocate && panel.advocate.line.length >= 8 ? panel.advocate : panelLoading ? null : fallbackLine(c, 'advocate');
  const sk = panel && panel.skeptic && panel.skeptic.line.length >= 8 ? panel.skeptic : panelLoading ? null : fallbackLine(c, 'skeptic');

  const pct = Math.max(0, Math.min(100, (state.timerLeft / GAME_CONFIG.shiftSeconds) * 100));
  const rightPay = scoreCall(true, state.wager, false).delta;
  const wrongPay = GAME_CONFIG.wrongPenalty * state.wager;
  const isLast = state.index + 1 >= state.deck.length;

  return (
    <div className="shift">
      <header className="shift-bar">
        <div className="brand brand-small">
          <span className="brand-mark" aria-hidden="true">
            L/L
          </span>
          <span className="brand-word">
            LARP <em>or</em> LEGIT
          </span>
        </div>

        <div className="shift-progress" aria-label={`Case ${state.index + 1} of ${state.deck.length}`}>
          {state.deck.map((d, i) => (
            <span key={`${d.id}-${i}`} className={`pip ${i < state.index ? 'done' : ''} ${i === state.index ? 'now' : ''}`} />
          ))}
          <span className="case-count">
            CASE {state.index + 1}/{state.deck.length}
          </span>
        </div>

        <div className={`timer ${danger ? 'danger' : warn ? 'warn' : ''}`} aria-live="off" aria-label={`Shift clock ${formatClock(state.timerLeft)}`}>
          <IconClock width={20} height={20} />
          <span className="timer-num">{formatClock(state.timerLeft)}</span>
        </div>

        <div className="shift-score" aria-label={`Score ${state.score}`}>
          {streak >= 2 && (
            <span key={streak} className="streak-tag">
              {streak >= 3 ? `${streak}× on fire` : `${streak}× streak`}
            </span>
          )}
          <span key={state.score} className="score-num pop">
            {state.score.toLocaleString()}
          </span>
          <span className="score-label">PTS</span>
        </div>

        <div className="shift-bar-actions">
          <button type="button" className="icon-btn dark" onClick={onToggleSound} aria-label={muted ? 'Unmute sound' : 'Mute sound'}>
            {muted ? <IconSoundOff /> : <IconSoundOn />}
          </button>
          <button
            type="button"
            className="icon-btn dark"
            onClick={() => game.setPaused(true)}
            disabled={!!reveal}
            aria-label="Pause shift"
            title="Pause shift (Esc)"
          >
            <IconPause />
          </button>
        </div>
      </header>

      {tickers
        .filter((t) => t.target === 'clock')
        .map((t) => (
          <span key={t.key} className={`ticker clock-ticker ${t.kind}`} aria-hidden="true">
            {t.text}
          </span>
        ))}

      <div className="timer-track" aria-hidden="true">
        <div className={`timer-fill ${danger ? 'danger' : ''}`} style={{ width: `${pct}%` }} />
      </div>

      <div className="desk-activity" aria-live="polite">
        {activity !== 'idle' && (
          <span>
            <span className="dot-pulse" aria-hidden="true" /> {ACTIVITY_TEXT[activity]}
          </span>
        )}
      </div>

      <main className="desk">
        <section className="pitch-col dossier-in" key={c.id} aria-label="Pitch file">
          <article className="pitch-card">
            <div className="pitch-top">
              <span className="file-tag">PITCH FILE · {String(state.index + 1).padStart(2, '0')}</span>
              {c.origin === 'ai' ? (
                <span className="origin-tag ai" title={c.validatedBy ?? 'Generated by the AI pitch desk'}>
                  <IconSpark width={12} height={12} /> AI PITCH · VERIFIED
                </span>
              ) : (
                <span
                  className="origin-tag bank"
                  title="Hand-authored training case. It passes the same deterministic solver as AI pitches and is the instant-start / fallback deck."
                >
                  DESK TRAINING CASE
                </span>
              )}
            </div>

            <div className="pitch-head">
              <div>
                <span className="category-tag">{c.venture.category}</span>
                <h2 className="venture-name">{c.venture.name}</h2>
                <p className="oneliner">{c.venture.oneLiner}</p>
              </div>
              <div className="founder">
                <span className="avatar" aria-hidden="true">
                  {initials(c.founder.name)}
                </span>
                <div className="founder-meta">
                  <strong>{c.founder.name}</strong>
                  <span>
                    {c.founder.role} · {c.founder.handle}
                  </span>
                </div>
              </div>
            </div>

            <div className="desk-note">
              <span className="desk-note-mark" aria-hidden="true">
                ▸
              </span>
              <span>{c.deskNote}</span>
            </div>
            <div className={`verified-line ${c.origin === 'ai' ? '' : 'muted'}`}>
              {c.origin === 'ai' && c.validatedBy
                ? `✓ ${c.validatedBy}`
                : '✓ Solver-checked training case — same evidence rules as AI pitches'}
            </div>

            <div className="claims">
              <h3 className="section-label">THE PITCH — THREE CLAIMS</h3>
              <ol>
                {c.claims.map((cl, i) => (
                  <li className="claim" key={cl.id}>
                    <span className="claim-no">{i + 1}</span>
                    <span className="claim-kind">{cl.kind}</span>
                    <span className="claim-text">{cl.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </article>

          <div className="receipts-head">
            <div>
              <h3 className="section-label">RECEIPTS ON FILE</h3>
              <p className="receipts-sub">
                Every flip costs {GAME_CONFIG.receiptCostSeconds}s. One receipt settles it — pin it.
              </p>
            </div>
            <span className="flip-count">
              {state.flipped.length}/{c.receipts.length} flipped
            </span>
          </div>

          <div className="receipt-grid">
            {c.receipts.map((r, ri) => (
              <div className="receipt-slot" key={r.id} style={{ '--i': ri } as CSSProperties}>
                <ReceiptCard
                  r={r}
                  cost={GAME_CONFIG.receiptCostSeconds}
                  flipped={state.flipped.includes(r.id)}
                  pinned={state.pinned === r.id}
                  revealed={!!reveal}
                  decisive={!!reveal && r.id === c.decisiveReceiptId}
                  onFlip={() => doFlip(r)}
                  onPin={() => doPin(r.id)}
                />
                {tickers
                  .filter((t) => t.target === 'card' && t.receipt === r.id)
                  .map((t) => (
                    <span key={t.key} className={`ticker card-ticker ${t.kind}`} aria-hidden="true">
                      {t.text}
                    </span>
                  ))}
              </div>
            ))}
          </div>
        </section>

        <aside className="side-col" aria-label="The panel">
          <div className="panel-box">
            <div className="panel-head">
              <span className="panel-title">The Panel</span>
              <span className={`panel-badge ${panelLoading ? 'typing' : ''}`}>
                {panelLoading ? 'panel typing…' : 'AI theatre'}
              </span>
            </div>
            <p className="panel-sub">Two models argue from the pitch alone. They cannot see the receipts.</p>
            <PanelCard role="advocate" line={adv} loading={panelLoading} />
            <PanelCard role="skeptic" line={sk} loading={panelLoading} />
          </div>
          <div className="rule-card">
            <p>
              <strong>How to read a receipt:</strong> an <em>independent record</em> (API, live fetch, registry, bank, store)
              can prove or break a claim. A <em>self-reported</em> README, badge, screenshot or email is only a claim.
            </p>
            <p className="rule-strong">Exactly one receipt is the smoking gun. Pin it for +{GAME_CONFIG.decisivePinBonus}.</p>
          </div>
        </aside>
      </main>

      {!reveal && (
        <div className="tray">
          <div className="tray-inner">
            <div className="wager-box">
              <span className="section-label">CONVICTION</span>
              <div className="wager-btns" role="group" aria-label="Wager conviction">
                {WAGER_OPTIONS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    className={`wager-btn ${state.wager === w ? 'active' : ''}`}
                    onClick={() => doWager(w)}
                    data-key={String(w)}
                    aria-pressed={state.wager === w}
                    aria-label={`Wager ${w} times`}
                  >
                    {w}×
                  </button>
                ))}
              </div>
              <span className="wager-math">
                right +{rightPay} · wrong −{wrongPay}
              </span>
            </div>

            <div className="call-box">
              {state.pinned === null && (
                <span className="pin-hint">
                  {state.flipped.length === 0
                    ? 'Receipts unflipped — calling blind is how LARPs win.'
                    : `Pin one receipt to chase the +${GAME_CONFIG.decisivePinBonus} smoking-gun bonus.`}
                </span>
              )}
              <button type="button" className="call-btn legit" data-key="l" onClick={() => doCall('LEGIT')}>
                <IconCheck width={19} height={19} /> LEGIT <kbd>L</kbd>
              </button>
              <button type="button" className="call-btn larp" data-key="p" onClick={() => doCall('LARP')}>
                <IconX width={19} height={19} /> LARP <kbd>P</kbd>
              </button>
            </div>
          </div>
        </div>
      )}

      {reveal && (
        <RevealSheet
          c={c}
          reveal={reveal}
          panel={panel}
          isLast={isLast}
          onNext={() => {
            sound.click();
            game.next();
          }}
        />
      )}

      {state.paused && !reveal && (
        <div className="modal-scrim" role="presentation">
          <div className="modal-card pause-card" role="dialog" aria-modal="true" aria-label="Shift paused">
            <p className="kicker">SHIFT PAUSED</p>
            <h2>The clock is stopped.</h2>
            <p className="pause-sub">
              {state.score.toLocaleString()} pts banked · {formatClock(state.timerLeft)} on the clock · case {state.index + 1}{' '}
              of {state.deck.length}
            </p>
            <div className="pause-actions">
              <button
                type="button"
                className="btn btn-primary btn-big"
                onClick={() => {
                  sound.click();
                  game.setPaused(false);
                }}
                autoFocus
              >
                <IconPlay width={18} height={18} /> Resume shift
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  sound.click();
                  game.finishEarly();
                }}
              >
                End shift early
              </button>
            </div>
            <p className="fineprint">
              Ending early banks your current points, gives no time bonus, and counts uncalled pitches as missed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
