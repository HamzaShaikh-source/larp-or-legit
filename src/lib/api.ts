import type {
  CoachRequest,
  CoachResult,
  DeskStats,
  GameCase,
  LeaderboardPost,
  LeaderboardPostResponse,
  LeaderboardView,
  PanelLine,
} from '../../shared/types';

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  timeoutMs?: number;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), opts.timeoutMs ?? 12000);
  try {
    const res = await fetch(path, {
      method: opts.method ?? 'GET',
      headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!res.ok) {
      const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
      const message = record && typeof record.error === 'string' ? record.error : `Request failed (${res.status})`;
      throw new ApiError(message, res.status, data);
    }
    return data as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface GenerateResponse {
  draftId: string;
  case: GameCase;
  checks: { solver: boolean; tell: string; model: string; hedged: boolean; ms: number; attempts: number };
}

export interface FillResponse {
  draftId: string;
  case: GameCase;
  model?: string;
  alreadyFilled?: boolean;
}

export interface VerifyResponse {
  verified: boolean;
  case?: GameCase;
  verifierModel: string;
  confidence: number;
  reason: string;
}

export interface PanelResponse {
  advocate: PanelLine;
  skeptic: PanelLine;
  generated: boolean;
}

export const api = {
  getStats: () => request<DeskStats>('/api/stats', { timeoutMs: 6000 }),
  postStats: (event: 'shift' | 'call') => request<DeskStats>('/api/stats', { method: 'POST', body: { event }, timeoutMs: 6000 }),
  getLeaderboard: () => request<LeaderboardView>('/api/leaderboard', { timeoutMs: 6000 }),
  postLeaderboard: (payload: LeaderboardPost) =>
    request<LeaderboardPostResponse>('/api/leaderboard', { method: 'POST', body: payload, timeoutMs: 7000 }),
  getPoolCase: (exclude: string[]) =>
    request<{ case: GameCase | null }>(`/api/case-pool?exclude=${encodeURIComponent(exclude.join(','))}`, { timeoutMs: 6000 }).then(
      (r) => r.case ?? null,
    ),
  generateCase: (want: 'LEGIT' | 'LARP') =>
    request<GenerateResponse>('/api/case-generate', { method: 'POST', body: { want }, timeoutMs: 10500 }),
  fillCase: (draftId: string) => request<FillResponse>('/api/case-fill', { method: 'POST', body: { draftId }, timeoutMs: 9500 }),
  verifyCase: (draftId: string) => request<VerifyResponse>('/api/case-verify', { method: 'POST', body: { draftId }, timeoutMs: 9500 }),
  getPanel: (caseId: string) => request<PanelResponse>('/api/panel', { method: 'POST', body: { caseId }, timeoutMs: 9000 }),
  getCoach: (payload: CoachRequest) => request<CoachResult>('/api/coach', { method: 'POST', body: payload, timeoutMs: 9500 }),
};
