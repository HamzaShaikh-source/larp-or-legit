import type { LeaderboardPost, LeaderboardView } from '../../shared/types';
import { cleanScoreInput } from '../../shared/leaderboard';
import { errorResponse, jsonResponse, readJsonBody, asString } from '../lib/http';
import { today } from '../lib/cases';
import { addToBoard, readBoardView } from '../lib/leaderboard';

/**
 * GET  /api/leaderboard — today's top ten scores.
 * POST /api/leaderboard — {score, called, correct, pins, name?, id?, token?} posts a finished
 *                         shift (or renames an entry with its id + token) and returns the top ten.
 */
export default async (req: Request): Promise<Response> => {
  if (req.method === 'GET') {
    const day = today();
    try {
      return jsonResponse(await readBoardView(day), 200, { 'Cache-Control': 'no-store' });
    } catch {
      const empty: LeaderboardView = { day, entries: [], total: 0 };
      return jsonResponse(empty);
    }
  }

  if (req.method === 'POST') {
    const body = await readJsonBody(req);
    if (!body) return errorResponse('Missing score.');
    const post: LeaderboardPost = {
      score: typeof body.score === 'number' ? body.score : NaN,
      called: typeof body.called === 'number' ? body.called : 0,
      correct: typeof body.correct === 'number' ? body.correct : 0,
      pins: typeof body.pins === 'number' ? body.pins : 0,
      name: asString(body.name, 64),
      id: asString(body.id, 40),
      token: asString(body.token, 64),
    };
    if (!cleanScoreInput(post)) return errorResponse('Score out of range.', 400);
    try {
      const day = today();
      return jsonResponse(await addToBoard(post, day, Date.now()));
    } catch (err) {
      console.error('leaderboard failed', err instanceof Error ? err.message : err);
      return errorResponse('Leaderboard unavailable. Try again.', 503);
    }
  }
  return errorResponse('Method not allowed', 405);
};
