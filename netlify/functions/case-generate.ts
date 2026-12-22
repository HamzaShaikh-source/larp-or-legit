import type { GameCase, VerdictLabel } from '../../shared/types';
import { sanitizeSkeleton } from '../../shared/validate';
import { pickBlueprint } from '../../shared/blueprints';
import { bumpStats } from '../lib/cases';
import { errorResponse, jsonResponse, readJsonBody } from '../lib/http';
import { callJson, PANEL } from '../lib/model';
import { skeletonSystemPrompt, skeletonUser } from '../lib/gamePrompts';
import { putJson } from '../lib/store';
import { newId, truncate } from '../lib/util';

interface DraftRecord {
  case: GameCase;
  tell: string;
  createdAt: string;
}

/**
 * Step 1 of the AI pitch desk: write a compact fictional pitch + 4 receipt skeletons, then run
 * the deterministic solver (hidden weights/polarity must force the stated verdict with exactly
 * one decisive receipt). Stored as a draft; the prop department fills in receipt bodies next.
 */
export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);
  const body = (await readJsonBody(req)) ?? {};
  const wantRaw = typeof body.want === 'string' ? body.want.toUpperCase() : null;
  const want: VerdictLabel = wantRaw === 'LEGIT' || wantRaw === 'LARP' ? wantRaw : Math.random() < 0.5 ? 'LEGIT' : 'LARP';
  const { blueprint, seed } = pickBlueprint(want);
  const draftId = newId(8);
  const started = Date.now();

  try {
    const res = await callJson<Record<string, unknown>>({
      spec: PANEL.generator,
      system: skeletonSystemPrompt(want, blueprint, seed),
      user: skeletonUser(want, seed),
      maxTokens: 600,
      temperature: 0.75,
      timeoutMs: 6500,
    });

    const rawVerdict = typeof res.data.verdict === 'string' ? res.data.verdict.toUpperCase() : '';
    const check = sanitizeSkeleton(res.data, `ai-${draftId.toLowerCase()}`, rawVerdict === want ? want : undefined);
    if (!check.value) {
      await bumpStats({ rejected: 1 });
      return errorResponse('The pitch desk draft failed the solver.', 422, {
        problems: check.problems.slice(0, 8),
        model: res.model,
      });
    }
    const gm = check.value;
    gm.deskNote = `Fresh AI pitch · ${gm.venture.category || 'pitch'} · ${blueprint.tell}`;
    gm.validatedBy = chosenBlueprintLine(blueprint.tell);

    const draft: DraftRecord = { case: gm, tell: blueprint.tell, createdAt: new Date().toISOString() };
    await putJson(`drafts/${draftId}`, draft);
    await bumpStats({ generated: 1 });

    return jsonResponse(
      {
        draftId,
        case: gm,
        checks: {
          solver: true,
          tell: blueprint.tell,
          model: res.model,
          hedged: res.hedged,
          ms: Date.now() - started,
          attempts: 1,
        },
      },
      201,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Generation failed';
    return errorResponse(`Pitch desk is quiet right now (${truncate(message, 140)}).`, 502);
  }
};

function chosenBlueprintLine(tell: string): string {
  return `Solver-checked draft · ${tell}`;
}
