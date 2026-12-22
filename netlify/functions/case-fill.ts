import type { GameCase } from '../../shared/types';
import { applySnippets } from '../../shared/validate';
import { bumpStats } from '../lib/cases';
import { asString, errorResponse, jsonResponse, readJsonBody } from '../lib/http';
import { callJson, PANEL } from '../lib/model';
import { fillSystemPrompt, fillUser } from '../lib/gamePrompts';
import { getJson, putJson } from '../lib/store';
import { truncate } from '../lib/util';

interface DraftRecord {
  case: GameCase;
  tell: string;
  createdAt: string;
}

/**
 * Step 2 of the AI pitch desk: write receipt bodies for the four skeleton cards, merge them
 * and run the FULL deterministic validation (snippets, metadata, decisive receipt).
 */
export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);
  const body = await readJsonBody(req);
  if (!body) return errorResponse('Send a JSON body with a draftId.');
  const draftId = asString(body.draftId, 24).toUpperCase();
  if (!/^[A-Z0-9]{6,16}$/.test(draftId)) return errorResponse('Invalid draftId.', 400);

  const draft = await getJson<DraftRecord>(`drafts/${draftId}`);
  if (!draft?.case) return errorResponse('That draft is no longer on the desk.', 404);

  // Idempotent: the draft already has bodies.
  if (draft.case.receipts.every((r) => typeof r.snippet === 'string' && r.snippet.length >= 25)) {
    return jsonResponse({ draftId, case: draft.case, alreadyFilled: true });
  }

  const started = Date.now();
  try {
    const res = await callJson<Record<string, unknown>>({
      spec: PANEL.generator,
      system: fillSystemPrompt(),
      user: fillUser(draft.case),
      maxTokens: 460,
      temperature: 0.6,
      timeoutMs: 5600,
    });

    const checked = applySnippets(draft.case, res.data);
    if (!checked.value) {
      await bumpStats({ rejected: 1 });
      return errorResponse('The prop department could not fill the receipt cards.', 422, {
        problems: checked.problems.slice(0, 8),
        model: res.model,
      });
    }
    const filled = checked.value;
    await putJson(`drafts/${draftId}`, { ...draft, case: filled });
    return jsonResponse({
      draftId,
      case: filled,
      model: res.model,
      hedged: res.hedged,
      ms: Date.now() - started,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Fill failed';
    return errorResponse(`The prop department is out (${truncate(message, 140)}).`, 502);
  }
};
