// Minimal OpenAI-compatible chat client with hedged fallbacks.
// The panel runs on free-tier hosted models through an OpenAI-compatible proxy; a slow primary
// gets raced against a faster fallback so one sluggish provider cannot stall the audit.

export type ChatRole = 'system' | 'user';
export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ModelSpec {
  primary: string;
  fallback: string;
  hedgeMs: number;
}

export type ModelRole = 'generator' | 'verifier' | 'advocate' | 'skeptic' | 'coach';

export const PANEL: Record<ModelRole, ModelSpec> = {
  // The pitch desk writes fictional cases; a deterministic solver checks them and a blind
  // verifier on a different model has to independently reach the same verdict.
  generator: {
    primary: process.env.LARP_OR_LEGIT_MODEL_GENERATOR || 'deepseek-v4.1-flash:free',
    fallback: process.env.LARP_OR_LEGIT_MODEL_GENERATOR_FALLBACK || 'deepseek-v4-flash:free',
    hedgeMs: 1900,
  },
  verifier: {
    primary: process.env.LARP_OR_LEGIT_MODEL_VERIFIER || 'deepseek-v4-flash:free',
    fallback: process.env.LARP_OR_LEGIT_MODEL_VERIFIER_FALLBACK || 'deepseek-v4.1-flash:free',
    hedgeMs: 1900,
  },
  advocate: {
    primary: process.env.LARP_OR_LEGIT_MODEL_ADVOCATE || 'mimo-v2.5:free',
    fallback: process.env.LARP_OR_LEGIT_MODEL_ADVOCATE_FALLBACK || 'deepseek-v4.1-flash:free',
    hedgeMs: 1600,
  },
  skeptic: {
    primary: process.env.LARP_OR_LEGIT_MODEL_SKEPTIC || 'deepseek-v4-flash:free',
    fallback: process.env.LARP_OR_LEGIT_MODEL_SKEPTIC_FALLBACK || 'deepseek-v4.1-flash:free',
    hedgeMs: 2200,
  },
  coach: {
    primary: process.env.LARP_OR_LEGIT_MODEL_COACH || 'deepseek-v4.1-flash:free',
    fallback: process.env.LARP_OR_LEGIT_MODEL_COACH_FALLBACK || 'deepseek-v4-flash:free',
    hedgeMs: 2400,
  },
};

function config() {
  const base = (process.env.PITCHDESK_BASE_URL || process.env.OPENAI_BASE_URL || 'https://tokenharbor.ai/v1').replace(/\/+$/, '');
  const key = process.env.PITCHDESK_API_KEY || process.env.OPENAI_API_KEY || process.env.LLM_API_KEY || '';
  if (!key) throw new Error('No model API key is configured on this deployment.');
  return { base, key };
}

export function stripCodeFences(raw: string): string {
  let s = (raw || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  return s;
}

export function parseJsonLoose<T = unknown>(raw: string): T | null {
  const s = stripCodeFences(raw);
  if (!s) return null;
  const attempts = [s, s.replace(/,\s*([}\]])/g, '$1')];
  for (const candidate of attempts) {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      /* try next */
    }
  }
  return null;
}

interface CompleteOptions {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  temperature: number;
  timeoutMs?: number;
}

interface CompleteResult {
  content: string;
  model: string;
  tokens?: number;
}

async function complete(opts: CompleteOptions): Promise<CompleteResult> {
  const { base, key } = config();
  const timeoutMs = opts.timeoutMs ?? 20_000;
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Title': 'LARP OR LEGIT',
      },
      body: JSON.stringify({
        model: opts.model,
        messages: [
          { role: 'system', content: opts.system },
          { role: 'user', content: opts.user },
        ],
        max_tokens: opts.maxTokens,
        temperature: opts.temperature,
        stream: false,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    throw new Error(`model ${opts.model} unreachable (${msg})`);
  }
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`model ${opts.model} returned HTTP ${res.status}: ${text.slice(0, 180)}`);
  }
  let parsed: {
    model?: string;
    choices?: { message?: { content?: string | { type?: string; text?: string }[] } }[];
    usage?: { completion_tokens?: number; total_tokens?: number };
  };
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`model ${opts.model} returned a non-JSON envelope`);
  }
  const rawContent = parsed.choices?.[0]?.message?.content;
  const content = Array.isArray(rawContent)
    ? rawContent.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('')
    : typeof rawContent === 'string'
      ? rawContent
      : '';
  if (!content.trim()) throw new Error(`model ${opts.model} returned an empty reply`);
  return {
    content,
    model: parsed.model || opts.model,
    tokens: parsed.usage?.completion_tokens ?? parsed.usage?.total_tokens,
  };
}

export interface JsonCallResult<T> {
  data: T;
  model: string;
  requestedModel: string;
  hedged: boolean;
  elapsedMs: number;
  tokens?: number;
}

/**
 * Ask for a JSON object. The primary model is launched immediately; if it has not produced
 * valid JSON within `hedgeMs`, the fallback is launched in parallel and whichever succeeds
 * first wins. If the primary fails outright, the fallback starts at once.
 */
export function callJson<T>(opts: {
  spec: ModelSpec;
  system: string;
  user: string;
  maxTokens: number;
  temperature?: number;
  timeoutMs?: number;
}): Promise<JsonCallResult<T>> {
  const started = Date.now();
  const temperature = opts.temperature ?? 0.15;
  const { spec } = opts;

  return new Promise<JsonCallResult<T>>((resolve, reject) => {
    let inFlight = 0;
    let failed = 0;
    let launched = 0;
    let fallbackLaunched = false;
    let settled = false;
    const errors: string[] = [];

    const rejectNow = () => {
      if (settled) return;
      settled = true;
      clearTimeout(hedgeTimer);
      reject(new Error(errors.join(' | ') || 'All models failed'));
    };

    const launchFallback = () => {
      if (fallbackLaunched || settled) return;
      if (!spec.fallback || spec.fallback === spec.primary) {
        if (inFlight === 0) rejectNow();
        return;
      }
      fallbackLaunched = true;
      launch(spec.fallback, 'Your previous reply was not valid JSON. Return ONLY the minified JSON object requested. No prose, no code fences, no trailing commas.');
    };

    const settleFail = (message: string) => {
      failed++;
      errors.push(message);
      if (settled) return;
      if (!fallbackLaunched && launched === 1) {
        launchFallback();
        return;
      }
      if (inFlight === 0 && failed >= launched) rejectNow();
    };

    const launch = (model: string, nudge: string | null) => {
      launched++;
      inFlight++;
      const user = nudge ? `${opts.user}\n\n${nudge}` : opts.user;
      complete({ model, system: opts.system, user, maxTokens: opts.maxTokens, temperature, timeoutMs: opts.timeoutMs })
        .then((out) => {
          inFlight--;
          const data = parseJsonLoose<T>(out.content);
          if (!data || typeof data !== 'object') {
            settleFail(`model ${model} did not return valid JSON (got: ${stripCodeFences(out.content).slice(0, 120)})`);
            return;
          }
          if (settled) return;
          settled = true;
          clearTimeout(hedgeTimer);
          resolve({
            data,
            model: out.model || model,
            requestedModel: spec.primary,
            hedged: (out.model || model) !== spec.primary,
            elapsedMs: Date.now() - started,
            tokens: out.tokens,
          });
        })
        .catch((err: unknown) => {
          inFlight--;
          settleFail(err instanceof Error ? err.message : String(err));
        });
    };

    const hedgeTimer = setTimeout(() => {
      if (!settled && !fallbackLaunched) launchFallback();
    }, Math.max(250, spec.hedgeMs));

    launch(spec.primary, null);
  });
}
