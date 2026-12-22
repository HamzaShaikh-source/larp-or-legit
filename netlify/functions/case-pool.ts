import type { GameCase } from '../../shared/types';
import { jsonResponse } from '../lib/http';
import { randomPoolCase } from '../lib/cases';

/** GET /api/case-pool?exclude=a,b,c — next verified AI pitch, or null if the pool has none unseen. */
export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405);
  const url = new URL(req.url);
  const exclude = (url.searchParams.get('exclude') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);
  try {
    const c: GameCase | null = await randomPoolCase(exclude);
    return jsonResponse({ case: c }, 200, { 'Cache-Control': 'no-store' });
  } catch {
    return jsonResponse({ case: null });
  }
};
