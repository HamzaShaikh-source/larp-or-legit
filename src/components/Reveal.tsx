import type { GameCase } from '../../shared/types';
import { GAME_CONFIG } from '../../shared/types';
import { fallbackLine, type PanelData, type RevealState } from '../lib/useShift';
import { IconArrowRight } from './icons';

interface Props {
  c: GameCase;
  reveal: RevealState;
  panel?: PanelData;
  isLast: boolean;
  onNext: () => void;
}

export function RevealSheet({ c, reveal, panel, isLast, onNext }: Props) {
  const { breakdown, correct, called, pinnedDecisive, pinned, wager } = reveal;
  const verdict = c.verdict;
  const loading = !panel || panel.loading === true;
  const adv = !loading ? (panel && panel.advocate && panel.advocate.line.length >= 8 ? panel.advocate : fallbackLine(c, 'advocate')) : null;
  const sk = !loading ? (panel && panel.skeptic && panel.skeptic.line.length >= 8 ? panel.skeptic : fallbackLine(c, 'skeptic')) : null;
  const advRight = verdict === 'LEGIT';
  const skRight = verdict === 'LARP';
  const confidence = c.validatedBy?.match(/(\d+)%/)?.[1];
  const verifierModel = c.validatedBy?.split('·')[1]?.trim();

  const pinnedText = pinnedDecisive
    ? `pinned exhibit ${c.decisiveReceiptId} — the smoking gun (+${GAME_CONFIG.decisivePinBonus})`
    : pinned
      ? `pinned exhibit ${pinned}, not the smoking gun`
      : 'no exhibit pinned';

  return (
    <div className="reveal-scrim" role="presentation">
      <section className={`reveal-sheet ${correct ? 'right-call' : 'wrong-call'}`} role="dialog" aria-modal="true" aria-label={`Verdict: ${verdict}`}>
        <div className="reveal-top">
          <div key={c.id} className={`big-stamp ${verdict}`} aria-label={`True verdict: ${verdict}`}>
            {verdict}
          </div>
          <div className="reveal-heading">
            <p className="kicker">{correct ? 'CALLED IT' : 'FELL FOR IT'}</p>
            <h2>{verdict === 'LARP' ? `${c.venture.name} was a LARP.` : `${c.venture.name} checks out.`}</h2>
            <p className="reveal-called">
              You called <strong>{called}</strong> at {wager}× conviction · {pinnedText}.
            </p>
          </div>
          <div className="delta">
            <span className={correct ? 'delta-plus' : 'delta-minus'}>
              {correct ? `+${breakdown.delta}` : `−${Math.abs(breakdown.delta)}`}
            </span>
            <span className="delta-sub">
              {correct ? `+${reveal.timeBack}s back on the clock` : `−${GAME_CONFIG.wrongPenalty} × ${wager} conviction`}
            </span>
          </div>
        </div>

        <div className="why-box">
          <span className="section-label">THE TELL</span>
          <p>{c.verdictWhy}</p>
        </div>

        <div className="exhibit-review">
          <h3 className="section-label">THE RECORD, GRADED</h3>
          {c.receipts.map((r) => {
            const isDecisive = r.id === c.decisiveReceiptId;
            return (
              <div className={`review-row ${isDecisive ? 'is-decisive' : ''}`} key={r.id}>
                <span className="review-id">{r.id}</span>
                <div className="review-main">
                  <span className="review-label">
                    {r.label} <em>{r.sourceLabel}</em>
                  </span>
                  <span className="review-art">{r.artifact}</span>
                </div>
                <span className="review-tags">
                  {isDecisive ? (
                    <span className="review-tag decisive">SMOKING GUN</span>
                  ) : r.weight === 'hard' ? (
                    <span className="review-tag hard">CONTEXT</span>
                  ) : (
                    <span className="review-tag soft">SELF-REPORTED</span>
                  )}
                  {pinned === r.id && <span className="review-tag picked">YOUR PICK</span>}
                </span>
              </div>
            );
          })}
        </div>

        <div className="panel-reactions">
          <div className="reaction advocate">
            <div className="reaction-top">
              <span className="role">ADVOCATE</span>
              {adv && <span className="model-tag">{adv.model || 'model'}</span>}
            </div>
            {loading || !adv ? (
              <div className="reaction-line-loading" aria-label="Advocate line loading">
                <span />
                <span />
              </div>
            ) : (
              <p className="reaction-line">“{adv.line}”</p>
            )}
            <span className={`was-right ${advRight ? 'hit' : 'miss'}`}>
              {advRight ? '✓ right this time' : '✗ bought the pitch'}
            </span>
          </div>
          <div className="reaction skeptic">
            <div className="reaction-top">
              <span className="role">SKEPTIC</span>
              {sk && <span className="model-tag">{sk.model || 'model'}</span>}
            </div>
            {loading || !sk ? (
              <div className="reaction-line-loading" aria-label="Skeptic line loading">
                <span />
                <span />
              </div>
            ) : (
              <p className="reaction-line">“{sk.line}”</p>
            )}
            <span className={`was-right ${skRight ? 'hit' : 'miss'}`}>
              {skRight ? '✓ right this time' : '✗ doubted a real build'}
            </span>
          </div>
        </div>
        <p className="panel-caveat">
          The panel is theatre: both models argue from the pitch alone and never see the receipts. One of them is always
          right — the evidence is what tells you which.
        </p>

        <details className="pipeline-audit">
          <summary>
            <span className="section-label">PIPELINE AUDIT</span>
            <span className="audit-chips">
              <span className="audit-chip pass">Solver PASS</span>
              {c.origin === 'ai' ? (
                <span className="audit-chip pass">
                  {confidence ? `Blind verifier ${confidence}%` : 'Blind-verified'}
                </span>
              ) : (
                <span className="audit-chip">Hand-authored</span>
              )}
              <span className="audit-chip mono">
                {c.origin === 'ai' ? (verifierModel ?? 'separate model') : 'desk training deck'}
              </span>
            </span>
          </summary>
          <ul className="audit-list">
            <li>
              <strong>Source:</strong>{' '}
              {c.origin === 'ai'
                ? 'written by the AI pitch desk (deepseek-v4.1-flash:free), then checked. No AI case is trusted as-is.'
                : 'hand-authored training case from the instant-start deck.'}
            </li>
            <li>
              <strong>Deterministic solver: PASS.</strong> Plain code (no AI) checked the schema, lengths and evidence
              rules: exactly one decisive independent record with the right polarity; the solver derived the verdict
              itself.
            </li>
            <li>
              <strong>Blind verifier:</strong>{' '}
              {c.origin === 'ai'
                ? `${c.validatedBy ?? 'a separate model with hidden labels'}. It had to name the same verdict and the same decisive exhibit (at least 60% confidence) or the case was rejected before your desk.`
                : 'not used on bank cases. Every AI case passes a blind verifier on a different model.'}
            </li>
            <li>
              <strong>Golden answer:</strong> {verdict}, decisive exhibit {c.decisiveReceiptId}.
            </li>
          </ul>
        </details>

        <div className="reveal-actions">
          <button type="button" className="btn btn-primary btn-big" onClick={onNext} autoFocus>
            {isLast ? 'See your shift report' : 'Next pitch'} <IconArrowRight />
          </button>
          <span className="kbd-hint">
            <kbd>Enter</kbd> to continue · clock paused
          </span>
        </div>
      </section>
    </div>
  );
}
