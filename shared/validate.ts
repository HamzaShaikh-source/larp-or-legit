import type { ClaimKind, GameCase, GameReceipt, Polarity, ReceiptSource, VerdictLabel } from './types';

const SOURCES: ReceiptSource[] = ['github', 'web', 'billing', 'social', 'press', 'registry', 'readme', 'doc', 'other'];
const KINDS: ClaimKind[] = ['code', 'live', 'traction', 'skill', 'other'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const POLARITIES: Polarity[] = ['supports', 'contradicts', 'neutral'];

const REAL_BRAND =
  /\b(google|openai|anthropic|meta|apple|microsoft|amazon|netflix|stripe|uber|airbnb|tesla|nvidia|github|vercel|shopify|spotify|twitter|linkedin|figma|notion|slack|discord|zoom|tiktok|instagram|whatsapp|snapchat|reddit|dropbox|coinbase|revolut|phonepe|paytm|razorpay|zomato|swiggy|flipkart|nykaa|cred|zepto|byju|unacademy|infosys|tcs|wipro|ycombinator|yc|forbes|techcrunch|product hunt)\b/i;

export interface CaseCheck {
  ok: boolean;
  problems: string[];
  derived: VerdictLabel | null;
}

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** Trim to a word boundary so labels never end mid-word when a model writes too long. */
function clipWords(v: unknown, max: number): string {
  const s = str(v, max + 12);
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return (space >= Math.floor(max * 0.6) ? cut.slice(0, space) : cut).replace(/[\s,;/\-]+$/, '');
}

/** Deterministic solver: what verdict do the hidden evidence weights force? */
export function deriveVerdict(receipts: Array<{ weight: string; polarity: string }>): VerdictLabel | null {
  const hardContradiction = receipts.some((r) => r.weight === 'hard' && r.polarity === 'contradicts');
  if (hardContradiction) return 'LARP';
  const hardSupport = receipts.some((r) => r.weight === 'hard' && r.polarity === 'supports');
  if (hardSupport) return 'LEGIT';
  return null;
}

export function validateCase(raw: unknown): CaseCheck {
  const problems: string[] = [];
  const c = (raw && typeof raw === 'object' ? raw : {}) as Partial<GameCase>;
  if (!c.founder || typeof c.founder !== 'object') problems.push('founder missing');
  if (!c.venture || typeof c.venture !== 'object') problems.push('venture missing');
  if (!Array.isArray(c.claims) || c.claims.length !== 3) problems.push('exactly 3 claims required');
  if (!Array.isArray(c.receipts) || c.receipts.length < 4 || c.receipts.length > 5) problems.push('4-5 receipts required');
  if (c.verdict !== 'LEGIT' && c.verdict !== 'LARP') problems.push('verdict must be LEGIT or LARP');

  const claims = Array.isArray(c.claims) ? c.claims : [];
  claims.forEach((cl, i) => {
    if (!cl || str(cl.text, 130).length < 10) problems.push(`claim ${i + 1} too short`);
  });
  const receipts = Array.isArray(c.receipts) ? c.receipts : [];
  const ids = receipts.map((r) => r?.id);
  receipts.forEach((r, i) => {
    if (!r) {
      problems.push(`receipt ${i + 1} missing`);
      return;
    }
    if (r.id !== LETTERS[i]) problems.push(`receipt ${i + 1} must have id ${LETTERS[i]}`);
    if (!SOURCES.includes(r.source)) problems.push(`receipt ${r.id} has invalid source`);
    if (!['hard', 'soft'].includes(r.weight)) problems.push(`receipt ${r.id} has invalid weight`);
    if (!POLARITIES.includes(r.polarity)) problems.push(`receipt ${r.id} has invalid polarity`);
    if (str(r.sourceLabel, 70).length < 3) problems.push(`receipt ${r.id} missing sourceLabel`);
    if (str(r.label, 50).length < 2) problems.push(`receipt ${r.id} missing label`);
    if (str(r.artifact, 110).length < 4) problems.push(`receipt ${r.id} missing artifact`);
    if (str(r.snippet, 360).length < 25) problems.push(`receipt ${r.id} snippet too short`);
  });
  if (new Set(ids).size !== ids.length) problems.push('duplicate receipt ids');

  const decisiveId = c.decisiveReceiptId;
  const decisive = receipts.find((r) => r?.id === decisiveId);
  if (!decisive) problems.push('decisiveReceiptId does not match a receipt');
  if (decisive) {
    if (decisive.weight !== 'hard') problems.push('decisive receipt must be independent (hard) evidence');
    if (c.verdict === 'LARP' && decisive.polarity !== 'contradicts') problems.push('a LARP case needs a hard contradicting decisive receipt');
    if (c.verdict === 'LEGIT' && decisive.polarity !== 'supports') problems.push('a LEGIT case needs a hard supporting decisive receipt');
  }
  // One smoking gun only: a single hard receipt settles the case, everything else is context or self-reported.
  const hardContradictions = receipts.filter((r) => r?.weight === 'hard' && r?.polarity === 'contradicts');
  const hardSupports = receipts.filter((r) => r?.weight === 'hard' && r?.polarity === 'supports');
  if (c.verdict === 'LARP') {
    if (hardContradictions.length !== 1) problems.push('a LARP case needs exactly one hard contradicting receipt');
    if (hardSupports.length !== 0) problems.push('a LARP case cannot contain a hard supporting receipt');
  }
  if (c.verdict === 'LEGIT') {
    if (hardSupports.length !== 1) problems.push('a LEGIT case needs exactly one hard supporting receipt');
    if (hardContradictions.length !== 0) problems.push('a LEGIT case cannot contain a hard contradicting receipt');
  }
  if (decisive && receipts.some((r) => r?.id !== decisiveId && r?.weight === 'hard' && (r?.polarity === 'supports' || r?.polarity === 'contradicts') && r?.polarity === decisive.polarity)) {
    problems.push('only the decisive receipt may carry the smoking-gun signal');
  }
  const derived = deriveVerdict(receipts as Array<{ weight: string; polarity: string }>);
  if (derived && c.verdict && derived !== c.verdict) problems.push(`solver derives ${derived} but case says ${c.verdict}`);

  if (str(c.verdictWhy, 320).length < 25) problems.push('verdictWhy too short');
  if (str(c.deskNote, 100).length < 2) problems.push('deskNote missing');
  if (c.founder) {
    if (str(c.founder.name, 44).length < 2) problems.push('founder name missing');
    if (str(c.founder.handle, 40).length < 2) problems.push('founder handle missing');
    if (str(c.founder.role, 44).length < 2) problems.push('founder role missing');
  }
  if (c.venture) {
    if (str(c.venture.name, 40).length < 2) problems.push('venture name missing');
    if (str(c.venture.oneLiner, 160).length < 12) problems.push('venture oneLiner too short');
    if (str(c.venture.category, 32).length < 2) problems.push('venture category missing');
    if (c.venture.name && REAL_BRAND.test(c.venture.name)) problems.push('venture name collides with a real brand');
    if (c.venture.oneLiner && REAL_BRAND.test(c.venture.oneLiner)) problems.push('oneLiner name-drops a real brand');
  }
  // Panel lines are theatre added at reveal time (authored for bank cases, generated lazily for AI cases).

  return { ok: problems.length === 0, problems, derived };
}

export interface SanitizeResult {
  value: GameCase | null;
  problems: string[];
  derived: VerdictLabel | null;
}

const FALLBACK_LABELS: Record<ReceiptSource, string> = {
  github: 'GitHub record',
  web: 'Live fetch',
  billing: 'Billing record',
  social: 'Social post',
  press: 'Press mention',
  registry: 'Registry filing',
  readme: 'README',
  doc: 'Document',
  other: 'Receipt',
};

/** Coerce raw model JSON into a structurally complete GameCase (no validation yet). */
export function coerceCase(raw: unknown, id: string, origin: 'ai' | 'bank' = 'ai'): GameCase {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const founderRaw = (r.founder ?? {}) as Record<string, unknown>;
  const ventureRaw = (r.venture ?? {}) as Record<string, unknown>;
  const claimsRaw = Array.isArray(r.claims) ? r.claims : [];
  const receiptsRaw = Array.isArray(r.receipts) ? r.receipts : [];
  const panelRaw = (r.panel ?? {}) as Record<string, unknown>;
  const advRaw = (panelRaw.advocate ?? {}) as Record<string, unknown>;
  const skRaw = (panelRaw.skeptic ?? {}) as Record<string, unknown>;

  const handle = str(founderRaw.handle, 28).replace(/^@+/, '');
  const verdict = str(r.verdict, 8).toUpperCase() as VerdictLabel;

  return {
    id,
    origin,
    deskNote: str(r.deskNote, 90) || 'Fresh pitch from the pitch desk',
    founder: {
      name: str(founderRaw.name, 40),
      handle: '@' + (handle || 'founder'),
      role: str(founderRaw.role, 40),
    },
    venture: {
      name: str(ventureRaw.name, 36),
      oneLiner: str(ventureRaw.oneLiner, 150),
      category: clipWords(ventureRaw.category, 28),
    },
    claims: claimsRaw.slice(0, 3).map((cl, i) => {
      const x = (cl ?? {}) as Record<string, unknown>;
      const kind = KINDS.includes(x.kind as ClaimKind) ? (x.kind as ClaimKind) : 'other';
      return { id: `C${i + 1}`, text: str(x.text, 120), kind };
    }),
    receipts: receiptsRaw.slice(0, 5).map((rc, i) => {
      const x = (rc ?? {}) as Record<string, unknown>;
      const source = SOURCES.includes(x.source as ReceiptSource) ? (x.source as ReceiptSource) : 'other';
      const weight = x.weight === 'hard' ? 'hard' : 'soft';
      const polarity: Polarity = x.polarity === 'supports' || x.polarity === 'contradicts' ? (x.polarity as Polarity) : 'neutral';
      return {
        id: LETTERS[i],
        source,
        sourceLabel: str(x.sourceLabel, 64),
        label: str(x.label, 44) || FALLBACK_LABELS[source],
        artifact: str(x.artifact, 100),
        snippet: str(x.snippet, 340),
        weight,
        polarity,
      };
    }),
    verdict,
    decisiveReceiptId: str(r.decisiveReceiptId, 2).toUpperCase(),
    verdictWhy: str(r.verdictWhy, 300),
    panel: {
      advocate: { model: '', line: str(advRaw.line, 180) },
      skeptic: { model: '', line: str(skRaw.line, 180) },
    },
  };
}

/** Validate every rule except the snippet body (used for freshly written skeletons). */
export function validateSkeleton(gm: GameCase): CaseCheck {
  const placeholder = 'Placeholder receipt body awaiting the prop department.';
  const patched: GameCase = {
    ...gm,
    receipts: gm.receipts.map((r) => ({ ...r, snippet: r.snippet && r.snippet.length >= 25 ? r.snippet : placeholder })),
  };
  return validateCase(patched);
}

/** Coerce a model's JSON into a GameCase, then run the deterministic solver over it. */
export function sanitizeGeneratedCase(raw: unknown, id: string): SanitizeResult {
  const gm = coerceCase(raw, id);
  const check = validateCase(gm);
  return { value: check.ok ? gm : null, problems: check.problems, derived: check.derived };
}

/** Step 1 of the AI desk: full case minus receipt bodies. */
export function sanitizeSkeleton(raw: unknown, id: string, forcedVerdict?: VerdictLabel): SanitizeResult {
  const gm = coerceCase(raw, id);
  if (forcedVerdict) gm.verdict = forcedVerdict;
  const check = validateSkeleton(gm);
  return { value: check.ok ? gm : null, problems: check.problems, derived: check.derived };
}

/** Step 2 of the AI desk: merge the prop department's snippets into the skeleton and validate fully. */
export function applySnippets(skeleton: GameCase, raw: unknown): SanitizeResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const src = Array.isArray(raw) ? raw : Array.isArray(r.snippets) ? r.snippets : [];
  const byId = new Map<string, string>();
  for (const item of src) {
    if (!item || typeof item !== 'object') continue;
    const x = item as Record<string, unknown>;
    const id = str(x.id, 2).toUpperCase().slice(0, 1);
    const snippet = str(x.snippet, 340);
    if (id && snippet) byId.set(id, snippet);
  }
  const filled: GameCase = {
    ...skeleton,
    receipts: skeleton.receipts.map((rc) => ({ ...rc, snippet: byId.get(rc.id) ?? '' })),
  };
  const check = validateCase(filled);
  return { value: check.ok ? filled : null, problems: check.problems, derived: check.derived };
}

export function letterForIndex(i: number): string {
  return LETTERS[i] ?? 'Z';
}
