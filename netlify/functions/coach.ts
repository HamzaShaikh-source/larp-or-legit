import type { CoachRequest, CoachResult, VerdictLabel } from '../../shared/types';
import { errorResponse, jsonResponse, readJsonBody } from '../lib/http';
import { callJson, PANEL } from '../lib/model';
import { coachSystemPrompt, coachUser } from '../lib/gamePrompts';
import { clamp, truncate } from '../lib/util';

function toVerdict(v: unknown): VerdictLabel {
  return String(v).toUpperCase() === 'LEGIT' ? 'LEGIT' : 'LARP';
}

function sanitizeCoachRequest(raw: unknown): CoachRequest {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const missedRaw = Array.isArray(r.missed) ? r.missed : [];
  const missed = missedRaw
    .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
    .slice(0, 6)
    .map((m) => ({
      venture: truncate(String(m.venture ?? ''), 40),
      trueVerdict: toVerdict(m.trueVerdict),
      called: toVerdict(m.called),
      tell: truncate(String(m.tell ?? ''), 90),
    }));
  const best = r.bestCall && typeof r.bestCall === 'object' ? (r.bestCall as Record<string, unknown>) : null;
  const resultsRaw = Array.isArray(r.results) ? r.results : [];
  const results = resultsRaw
    .slice(0, 8)
    .map((x) => (x === 'correct' || x === 'wrong' ? x : 'missed')) as CoachRequest['results'];
  return {
    score: Math.round(Number(r.score) || 0),
    rank: truncate(String(r.rank ?? 'Vibes Intern'), 40),
    called: clamp(Math.round(Number(r.called) || 0), 0, 20),
    correct: clamp(Math.round(Number(r.correct) || 0), 0, 20),
    total: clamp(Math.round(Number(r.total) || 0), 0, 20),
    wagersWon: clamp(Math.round(Number(r.wagersWon) || 0), 0, 40),
    decisivePins: clamp(Math.round(Number(r.decisivePins) || 0), 0, 20),
    missed,
    bestCall: best
      ? {
          venture: truncate(String(best.venture ?? ''), 40),
          trueVerdict: toVerdict(best.trueVerdict),
          wager: clamp(Math.round(Number(best.wager) || 1), 1, 3),
          pinnedDecisive: Boolean(best.pinnedDecisive),
        }
      : undefined,
    secondsLeft: clamp(Math.round(Number(r.secondsLeft) || 0), 0, 600),
    results: results as CoachRequest['results'],
  };
}

/** POST /api/coach — end-of-shift debrief written by the coach model from real shift stats. */
export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);
  const body = await readJsonBody(req);
  if (!body) return errorResponse('Send a JSON body with your shift stats.');
  const reqData = sanitizeCoachRequest(body);
  try {
    const res = await callJson<{ title?: unknown; verdict?: unknown; tip?: unknown }>({
      spec: PANEL.coach,
      system: coachSystemPrompt(),
      user: coachUser(reqData),
      maxTokens: 320,
      temperature: 0.7,
      timeoutMs: 5600,
    });
    const title = truncate(String(res.data.title ?? ''), 36) || 'Desk Debrief';
    const verdict = truncate(String(res.data.verdict ?? ''), 340);
    const tip = truncate(String(res.data.tip ?? ''), 150);
    if (verdict.length < 10) return errorResponse('The coach mumbled something unintelligible. Try again.', 502);
    const payload: CoachResult = { title, verdict, tip, model: res.model };
    return jsonResponse(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Coach unavailable';
    return errorResponse(`The coach stepped out (${truncate(message, 140)}).`, 502);
  }
};
