import type { DeskStats } from '../../shared/types';
import { bumpStats, emptyStats, readStats } from '../lib/cases';
import { errorResponse, jsonResponse, readJsonBody } from '../lib/http';

/** GET /api/stats — real desk counters for today. POST /api/stats {event: "shift"|"call"} bumps them. */
export default async (req: Request): Promise<Response> => {
  if (req.method === 'GET') {
    try {
      return jsonResponse(await readStats(), 200, { 'Cache-Control': 'no-store' });
    } catch {
      return jsonResponse(emptyStats());
    }
  }
  if (req.method === 'POST') {
    const body = await readJsonBody(req);
    if (!body) return errorResponse('Missing event.');
    const event = String(body.event ?? '');
    if (event !== 'shift' && event !== 'call') return errorResponse('Unknown event.', 400);
    try {
      const patch: Partial<DeskStats> = event === 'shift' ? { shifts: 1 } : { calls: 1 };
      const stats = await bumpStats(patch);
      return jsonResponse(stats);
    } catch {
      return jsonResponse(emptyStats());
    }
  }
  return errorResponse('Method not allowed', 405);
};
