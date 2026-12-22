import type { GameCase, VerdictLabel } from '../../shared/types';
import { bumpStats, addToPool } from '../lib/cases';
import { asString, errorResponse, jsonResponse, readJsonBody } from '../lib/http';
import { callJson, PANEL } from '../lib/model';
import { verifierSystemPrompt, verifierUser } from '../lib/gamePrompts';
import { getJson, putJson } from '../lib/store';
import { truncate } from '../lib/util';

interface DraftRecord {
  case: GameCase;
  tell: string;
  createdAt: string;
}

interface RawVerifier {
  verdict?: unknown;
  decisiveReceiptId?: unknown;
  coherent?: unknown;
  confidence?: unknown;
  reason?: unknown;
}

/**
 * Step 2 of the AI pitch desk: a different model, seeing only the pitch and receipt cards
 * (no hidden weights, polarity, verdict or decisive id), must independently name the same
 * verdict and the same decisive exhibit. Only then does the case enter the playable pool.
 */
export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);
  const body = await readJsonBody(req);
  if (!body) return errorResponse('Send a JSON body with a draftId.');
  const draftId = asString(body.draftId, 24).toUpperCase();
  if (!/^[A-Z0-9]{6,16}$/.test(draftId)) return errorResponse('Invalid draftId.', 400);

  const draft = await getJson<DraftRecord>(`drafts/${draftId}`);
  if (!draft || !draft.case) return errorResponse('That draft is no longer on the desk.', 404);

  const started = Date.now();
  try {
    const res = await callJson<RawVerifier>({
      spec: PANEL.verifier,
      system: verifierSystemPrompt(),
      user: verifierUser(draft.case),
      maxTokens: 160,
      temperature: 0,
      timeoutMs: 5600,
    });

    const raw = res.data;
    const verdict = String(raw.verdict ?? '').toUpperCase() as VerdictLabel;
    const decisive = String(raw.decisiveReceiptId ?? '').trim().toUpperCase().slice(0, 1);
    const coherent = raw.coherent !== false;
    const confidenceRaw = typeof raw.confidence === 'number' ? raw.confidence : parseFloat(String(raw.confidence ?? ''));
    const confidence = Number.isFinite(confidenceRaw) ? Math.min(1, Math.max(0, confidenceRaw > 1 ? confidenceRaw / 100 : confidenceRaw)) : 0;
    const reason = truncate(String(raw.reason ?? ''), 160);

    const agrees = verdict === draft.case.verdict && decisive === draft.case.decisiveReceiptId && coherent && confidence >= 0.6;
    if (!agrees) {
      await bumpStats({ rejected: 1 });
      await putJson(`drafts/${draftId}`, { ...draft, rejected: true });
      return jsonResponse({
        verified: false,
        reason:
          verdict !== draft.case.verdict
            ? `Blind verifier called it ${verdict || 'unclear'} instead of ${draft.case.verdict}.`
            : decisive !== draft.case.decisiveReceiptId
              ? `Blind verifier pinned exhibit ${decisive || '—'} instead of ${draft.case.decisiveReceiptId}.`
              : !coherent
                ? 'Blind verifier judged the case ambiguous.'
                : 'Blind verifier was not confident enough.',
        verifierModel: res.model,
        confidence,
        reasonText: reason,
        ms: Date.now() - started,
      });
    }

    const verified: GameCase = {
      ...draft.case,
      origin: 'ai',
      validatedBy: `Blind verifier · ${res.model} · ${Math.round(confidence * 100)}% confident`,
    };
    await addToPool(verified);
    await bumpStats({ verified: 1 });
    await putJson(`drafts/${draftId}`, { ...draft, verified: true });

    return jsonResponse({
      verified: true,
      case: verified,
      verifierModel: res.model,
      hedged: res.hedged,
      confidence,
      reason: reason || 'Blind verifier independently reached the same verdict and pinned the same decisive exhibit.',
      ms: Date.now() - started,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Verification failed';
    return errorResponse(`The blind verifier is unavailable (${truncate(message, 140)}).`, 502);
  }
};
