import { useEffect, useRef } from 'react';
import { GAME_CONFIG } from '../../shared/types';
import { IconX } from './icons';

interface Props {
  onClose: () => void;
}

const STEPS = [
  ['Read the pitch', 'Each founder makes three claims: traction, code, or a live product. Nothing is verified yet.'],
  ['Flip receipts', `The exhibits are on file as ${'EXHIBIT A–D'}. Each flip costs ${GAME_CONFIG.receiptCostSeconds} seconds from a shared ${GAME_CONFIG.shiftSeconds / 60}:${String(GAME_CONFIG.shiftSeconds % 60).padStart(2, '0')} shift clock.`],
  ['Pin the smoking gun', 'Exactly one receipt settles every case. Pin it before you call to chase the +60 bonus.'],
  ['Wager conviction and call it', 'Pick 1×, 2× or 3× and press LEGIT or LARP. Right calls pay and refund +5s. Wrong calls cost 50 × wager.'],
];

const FLOW = [
  {
    n: 1,
    title: 'Generator writes a fictional pitch',
    model: 'deepseek-v4.1-flash:free',
    body: 'One of eight blueprints chooses the verdict and the tell (thin repo, bought stars, fake raise, real CI, real bank settlements, and so on). The model writes the founder, venture, three claims and four receipt skeletons.',
  },
  {
    n: 2,
    title: 'Deterministic solver checks the skeleton',
    model: 'plain TypeScript, no AI',
    body: 'The solver reads hidden evidence fields the player never sees. Each case must contain exactly one decisive independent receipt with the right polarity, the rest may only be context or self-reported. The solver derives the verdict itself and compares.',
  },
  {
    n: 3,
    title: 'Prop desk writes the receipt bodies',
    model: 'deepseek-v4.1-flash:free',
    body: 'A second prompt fills each exhibit with concrete artifact text (numbers, files, quotes). Then the full solver runs again over schema, lengths, weights, polarity and the decisive exhibit.',
  },
  {
    n: 4,
    title: 'Blind verifier tries the case itself',
    model: 'deepseek-v4-flash:free',
    body: 'A different model sees only the pitch and the receipts — never the hidden labels, verdict or decisive id. It must independently name the same verdict AND the same decisive exhibit with confidence. If not, the case is rejected and never reaches your desk.',
  },
  {
    n: 5,
    title: 'The panel and the coach',
    model: 'mimo-v2.5:free · deepseek-v4-flash:free · deepseek-v4.1-flash:free',
    body: 'Advocate and Skeptic lines are written by two separate models from the pitch alone (theatre, not evidence). At the end of a shift the coach reads your real stats and writes your debrief.',
  },
];

export function HowTo({ onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="modal-scrim"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card howto" role="dialog" aria-modal="true" aria-labelledby="howto-title">
        <button ref={closeRef} type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close how to play">
          <IconX />
        </button>
        <p className="kicker">HOW TO PLAY &amp; HOW IT IS BUILT</p>
        <h2 id="howto-title">LARP or LEGIT</h2>
        <p className="howto-lead">
          <strong>The real problem:</strong> pitches, READMEs, launch posts and demo days reward confidence. AI made it free
          to sound funded, shipped and loved — and checking a claim costs time nobody wants to spend. This game makes that
          trade-off playable: every receipt you flip burns clock, and the loudest voice in the room is never evidence.
        </p>

        <h3>How to play</h3>
        <ol className="howto-steps">
          {STEPS.map(([title, body], i) => (
            <li key={title}>
              <span className="step-no">{i + 1}</span>
              <div>
                <strong>{title}</strong>
                <p>{body}</p>
              </div>
            </li>
          ))}
        </ol>

        <h3>What counts as proof</h3>
        <div className="evidence-key">
          <div className="key-card hard">
            <span className="weight-tag hard">INDEPENDENT RECORD</span>
            <p>A system of record nobody on the pitch can edit: GitHub API stats, a live HTTP response, a companies registry, a bank settlement export, a public store listing.</p>
          </div>
          <div className="key-card soft">
            <span className="weight-tag soft">SELF-REPORTED</span>
            <p>Copy the founder wrote or supplied: README claims, landing pages, hard-coded badges, cropped screenshots, emails. A claim is not a receipt.</p>
          </div>
        </div>

        <h3>Scoring</h3>
        <table className="score-table">
          <tbody>
            <tr>
              <td>Correct call</td>
              <td>
                +{GAME_CONFIG.basePoints} base, +25 for every wager step over 1×
              </td>
            </tr>
            <tr>
              <td>Correct call + decisive exhibit pinned</td>
              <td>+{GAME_CONFIG.decisivePinBonus}</td>
            </tr>
            <tr>
              <td>Correct call on the clock</td>
              <td>+{GAME_CONFIG.correctTimeBackSeconds}s back</td>
            </tr>
            <tr>
              <td>Wrong call</td>
              <td>−{GAME_CONFIG.wrongPenalty} × wager</td>
            </tr>
            <tr>
              <td>Uncalled pitch when the clock hits zero</td>
              <td>0, counts as missed</td>
            </tr>
            <tr>
              <td>End of shift</td>
              <td>+{GAME_CONFIG.remainingSecondBonus} per second left</td>
            </tr>
            <tr>
              <td>Ranks</td>
              <td>Vibes Intern → Junior Fact-Checker → Hype Detective → Receipt Auditor → Chief Receipts Officer</td>
            </tr>
          </tbody>
        </table>

        <h3>Your AI mode: the AI pitch desk</h3>
        <div className="howto-flow">
          {FLOW.map((f) => (
            <div className="flow-step" key={f.n}>
              <span className="step-no">{f.n}</span>
              <div>
                <strong>{f.title}</strong>
                <span>{f.body}</span>
                <small className="model-chip">{f.model}</small>
              </div>
            </div>
          ))}
        </div>
        <p className="fineprint">
          How puzzles are checked: a fresh AI case only enters the playable pool after the deterministic solver accepts the
          skeleton, the filled receipt bodies pass the full solver again, and the blind verifier — on a different model,
          blind to the hidden labels — names the same verdict and the same decisive exhibit. Anything else is rejected and
          counted on the lobby ledger.
        </p>

        <h3>Honest limits</h3>
        <p className="fineprint">
          Founders, companies, domains and receipts in this game are fictional. Receipts are game artifacts, not live lookups
          against real people or real repos. Free-tier models can be slow or unavailable: the game opens instantly on{' '}
          {GAME_CONFIG.casesPerShift} of 8 hand-authored, solver-checked training cases and falls back to them automatically
          when the AI desk is quiet. Scores and AI lines can vary between runs. The counters on the lobby are real numbers
          from this deployment’s ledger.
        </p>
      </div>
    </div>
  );
}
