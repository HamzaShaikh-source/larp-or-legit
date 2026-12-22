import { GAME_CONFIG } from '../../shared/types';
import type { Game } from '../lib/useShift';
import { sound } from '../lib/sound';
import { IconArrowRight, IconExternal, IconInfo, IconSoundOff, IconSoundOn, IconSpark } from './icons';

interface Props {
  game: Game;
  onHowTo: () => void;
  muted: boolean;
  onToggleSound: () => void;
}

const REPO_URL = 'https://github.com/HamzaShaikh-source/larp-or-legit';

export function Lobby({ game, onHowTo, muted, onToggleSound }: Props) {
  const { stats, best, state } = game;

  const start = () => {
    sound.start();
    game.startShift();
  };
  const toggleAi = () => {
    sound.click();
    game.toggleAi();
  };

  const cells = [
    { n: stats ? stats.verified : '—', label: 'AI pitches verified', sub: 'passed the solver and a blind verifier' },
    { n: stats ? stats.rejected : '—', label: 'AI drafts rejected blind', sub: 'weak receipts caught before your desk' },
    { n: stats ? stats.shifts : '—', label: 'Shifts played', sub: 'today' },
    { n: stats ? stats.calls : '—', label: 'Calls made', sub: 'today' },
  ];

  return (
    <div className="lobby-screen">
      <header className="masthead">
        <div className="brand" aria-label="LARP or Legit">
          <span className="brand-mark" aria-hidden="true">
            L/L
          </span>
          <span className="brand-word">
            LARP <em>or</em> LEGIT
          </span>
        </div>
        <nav className="mast-nav" aria-label="Main">
          <button type="button" className="nav-btn" onClick={onHowTo}>
            <IconInfo width={16} height={16} /> How to play
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? <IconSoundOff /> : <IconSoundOn />}
          </button>
          <a className="icon-btn" href={REPO_URL} target="_blank" rel="noreferrer" aria-label="GitHub repository" title="GitHub repository">
            <IconExternal />
          </a>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="kicker">
              <span className="kicker-dot" aria-hidden="true" />
              THE RECEIPTS GAME · LARPATHON EDITION
            </p>
            <h1 className="display">
              <span className="w-larp">LARP</span>
              <span className="w-or">or</span>
              <span className="w-legit">LEGIT</span>
            </h1>
            <p className="hero-lead">
              Six founders pitch. Three claims each. The receipts are on your desk — but every flip costs time.{' '}
              <strong>Read the record. Pin the smoking gun. Call it before 6 PM.</strong>
            </p>
            <div className="hero-cta">
              <button type="button" className="btn btn-primary btn-big" onClick={start}>
                Start a shift <IconArrowRight />
              </button>
              <span className="cta-meta">
                {GAME_CONFIG.casesPerShift} pitches · 2:30 on the clock · about 3 minutes
              </span>
            </div>

            <div className="ai-switch-row">
              <button
                type="button"
                role="switch"
                aria-checked={state.aiMode}
                aria-label="AI pitch desk"
                className={`switch ${state.aiMode ? 'on' : ''}`}
                onClick={toggleAi}
              >
                <span className="switch-dot" />
              </button>
              <p>
                <strong>AI pitch desk</strong>{' '}
                <span>
                  writes fresh cases with free LLMs. A deterministic solver and a blind verifier on a different model check
                  every one before it reaches your desk.
                </span>
              </p>
            </div>

            {best && (
              <div className="best-strip">
                Personal best · <strong>{best.score.toLocaleString()} pts</strong> · {best.rank}
              </div>
            )}
          </div>

          <aside className="hero-art" aria-hidden="true">
            <div className="art-card pitch">
              <div className="art-card-top">
                <span>PITCH FILE · 03</span>
                <span>AI PITCH</span>
              </div>
              <h3>LumenPitch</h3>
              <p className="art-one">“AI pitch coach used by 40,000 founders.”</p>
              <div className="art-claims">
                <span>40,000 active founders</span>
                <span>Live at lumenpitch.io</span>
                <span>Custom model, built in-house</span>
              </div>
              <div className="art-stamp larp">LARP</div>
            </div>
            <div className="art-receipt r2">
              <span className="exhibit">EXHIBIT B</span>
              <strong>Live fetch</strong>
              <span className="art-mono">domain parked · 0.4 s · no app</span>
            </div>
            <div className="art-receipt r1">
              <span className="exhibit">EXHIBIT A</span>
              <strong>GitHub API · 3 commits</strong>
              <span className="art-mono">3 commits · 0 tests · no model code</span>
              <span className="art-tag">SMOKING GUN</span>
            </div>
            <div className="art-clock">
              <span>SHIFT CLOCK</span>
              <strong>01:47</strong>
            </div>
          </aside>
        </section>

        <section className="why-strip" aria-label="Why this game">
          <article className="why-card">
            <span className="why-no">01 · THE PROBLEM</span>
            <h3>Anyone can sound funded.</h3>
            <p>
              AI made confident pitches, polished READMEs and fake traction free. Every day we read them — and checking
              takes time nobody spends.
            </p>
          </article>
          <article className="why-card">
            <span className="why-no">02 · THE GAME</span>
            <h3>Checking costs time.</h3>
            <p>
              Every receipt you flip burns {GAME_CONFIG.receiptCostSeconds} seconds from a 2:30 shift clock. Pin the receipt
              that settles it, wager your conviction, and call LEGIT or LARP.
            </p>
          </article>
          <article className="why-card">
            <span className="why-no">03 · THE TWIST</span>
            <h3>The panel is theatre.</h3>
            <p>
              An AI Advocate and an AI Skeptic argue over every pitch. Neither can see the receipts. Only evidence counts —
              exactly one record is the smoking gun.
            </p>
          </article>
        </section>

        <section className="desk-stats" aria-label="Today's desk ledger">
          <div className="stats-panel">
            <div className="stats-title">
              <span>Today’s desk ledger</span>
              <strong>Receipts, not vibes.</strong>
              <small>Live counters from this deployment. No mock numbers.</small>
            </div>
            {cells.map((cell) => (
              <div className="stat" key={cell.label}>
                <div className="stat-num">{cell.n}</div>
                <div className="stat-label">{cell.label}</div>
                <div className="stat-sub">{cell.sub}</div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <p>
          Built in one 6-hour sprint for LARPATHON · <em>The More You LARP, The Less You LARP.</em> Free models:{' '}
          <span className="foot-mono">deepseek-v4.1-flash:free · deepseek-v4-flash:free · mimo-v2.5:free</span>
        </p>
        <p className="foot-right">
          <button type="button" className="link-btn" onClick={onHowTo}>
            <IconSpark width={14} height={14} /> How the AI pitch desk checks puzzles
          </button>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
