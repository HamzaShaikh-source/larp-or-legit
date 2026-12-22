import type { GameCase, PanelLine } from '../../shared/types';
import { asString, errorResponse, jsonResponse, readJsonBody } from '../lib/http';
import { callJson, PANEL } from '../lib/model';
import { advocateSystemPrompt, panelLineUser, skepticSystemPrompt } from '../lib/gamePrompts';
import { findCase } from '../lib/cases';
import { getJson, putJson } from '../lib/store';
import { truncate } from '../lib/util';

interface PanelResponse {
  advocate: PanelLine;
  skeptic: PanelLine;
  generated: boolean;
}

interface Cached extends PanelResponse {
  at: string;
}

async function line(role: 'advocate' | 'skeptic', c: GameCase): Promise<PanelLine | null> {
  try {
    const res = await callJson<{ line?: unknown }>({
      spec: PANEL[role],
      system: role === 'advocate' ? advocateSystemPrompt() : skepticSystemPrompt(),
      user: panelLineUser(c),
      maxTokens: 140,
      temperature: role === 'advocate' ? 0.85 : 0.55,
      timeoutMs: 5000,
    });
    const raw = String(res.data.line ?? '').replace(/^["'“”]+|["'“”]+$/g, '').trim();
    if (raw.length < 8) return null;
    return { model: res.model, line: truncate(raw, 170) };
  } catch {
    return null;
  }
}

function fallbackFor(role: 'advocate' | 'skeptic', c: GameCase): PanelLine {
  const authored = c.panel?.[role];
  if (authored?.line && authored.line.length >= 8) return authored;
  if (role === 'advocate') {
    return { model: 'House counsel', line: `Give ${c.venture.name} a fair hearing — early teams deserve the benefit of the doubt.` };
  }
  return { model: 'House counsel', line: `Polished copy is not a receipt. Check what ${c.venture.name} can actually prove.` };
}

/** POST /api/panel {caseId} — two different models write one line each after the call is revealed. */
export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);
  const body = await readJsonBody(req);
  if (!body) return errorResponse('Send a JSON body with a caseId.');
  const caseId = asString(body.caseId, 80);
  if (!caseId) return errorResponse('Missing caseId.');

  const c = await findCase(caseId);
  if (!c) return errorResponse('No such case on file.', 404);

  // v2: the panel now sees only the pitch (never the receipt headlines), so old lines are stale.
  const cacheKey = `panel/v2/${caseId}`;
  try {
    const cached = await getJson<Cached>(cacheKey);
    if (cached && cached.advocate?.line && cached.skeptic?.line) {
      return jsonResponse({ advocate: cached.advocate, skeptic: cached.skeptic, generated: true } satisfies PanelResponse, 200, {
        'Cache-Control': 'no-store',
      });
    }
  } catch {
    /* cache miss is fine */
  }

  const [adv, sk] = await Promise.all([line('advocate', c), line('skeptic', c)]);
  const advocate = adv ?? fallbackFor('advocate', c);
  const skeptic = sk ?? fallbackFor('skeptic', c);
  const generated = Boolean(adv || sk);
  const payload: PanelResponse = { advocate, skeptic, generated };

  if (adv && sk) {
    try {
      await putJson(cacheKey, { ...payload, at: new Date().toISOString() } satisfies Cached);
    } catch {
      /* caching is best-effort */
    }
  }
  return jsonResponse(payload);
};
