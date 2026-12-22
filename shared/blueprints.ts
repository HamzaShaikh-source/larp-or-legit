/** Runtime copy of generation blueprints (the prompt module lives under netlify/lib). */
export interface GenBlueprint {
  verdict: 'LEGIT' | 'LARP';
  tell: string;
  categories: string[];
  smokingGun: string;
}

export const GEN_BLUEPRINTS: GenBlueprint[] = [
  {
    verdict: 'LARP',
    tell: 'Thin repo, inflated product',
    categories: ['EdTech', 'AI study tools', 'language learning', 'career coaching'],
    smokingGun:
      'The decisive receipt is a GitHub API tree/tests fetch (hard, contradicts) showing only a handful of commits and static/mock files: no tests, no CI, no backend or model code, while the pitch claims a sophisticated product used by thousands. Other receipts: repo metadata (hard neutral), a self-reported README stat (soft supports), account age (hard neutral), a founder-written memo (soft supports).',
  },
  {
    verdict: 'LARP',
    tell: 'Fake live link',
    categories: ['consumer apps', 'budgeting tools', 'health habits', 'creator tools'],
    smokingGun:
      'The pitch says the product is live at a specific domain; the decisive receipt is a live HTTP fetch (hard, contradicts) returning 404, a parked/for-sale page, or a bare waitlist page with no product behind it. Other receipts: partial GitHub repo (hard neutral), landing/README copy (soft supports), founder screenshot (soft supports), domain registration date (hard neutral).',
  },
  {
    verdict: 'LARP',
    tell: 'Template fork with fake stars',
    categories: ['DevTools', 'analytics', 'design systems', 'no-code tools'],
    smokingGun:
      'The pitch claims thousands of GitHub stars and a from-scratch build; the decisive receipt is a GitHub API repository fetch (hard, contradicts) showing a template fork with a handful of stars and the fork flag set. Other receipts: commit history (hard neutral), hard-coded README badges (soft supports), account age (hard neutral), cropped screenshot (soft supports).',
  },
  {
    verdict: 'LARP',
    tell: 'Phantom funding or credentials',
    categories: ['Productivity', 'B2B SaaS', 'climate', 'wellness'],
    smokingGun:
      'The pitch claims funding, an award, or official registration; the decisive receipt is a registry/filing lookup (hard, contradicts) showing no such filing, no grant, no award record. Other receipts: landing page copy (soft supports), cropped founder email (soft supports), partial GitHub repo (hard neutral), waitlist-only site fetch (hard neutral).',
  },
  {
    verdict: 'LARP',
    tell: 'Phantom package or downloads',
    categories: ['Developer tools', 'mobile utilities', 'browser extensions', 'templates'],
    smokingGun:
      'The pitch claims a published package or app-store listing with large downloads; the decisive receipt is a package-registry or app-store lookup (hard, contradicts) returning not found or tiny real numbers. Other receipts: README badges (soft supports), a small unrelated repo (hard neutral), founder post (soft supports), docs page fetch (hard neutral).',
  },
  {
    verdict: 'LEGIT',
    tell: 'Real open-source project',
    categories: ['open-source utilities', 'student tools', 'accessibility', 'civic tech'],
    smokingGun:
      'The decisive receipt is a GitHub API tests & CI fetch (hard, supports): dozens of commits, real test files, and a CI run passing on a recent release, matching the pitch. Other receipts: live site HTTP fetch (hard neutral), repo metadata (hard neutral), self-authored README (soft neutral), community listing (soft supports).',
  },
  {
    verdict: 'LEGIT',
    tell: 'Real product with independent money trail',
    categories: ['campus services', 'food', 'local commerce', 'tutoring'],
    smokingGun:
      'The pitch claims real paying usage; the decisive receipt is an independent payment/settlement export (hard, supports) such as a bank/UPI settlement summary or payment-processor payout report showing order counts and amounts matching the claim. Other receipts: live product fetch (hard neutral), repo/CI (hard neutral), founder post (soft supports), status page (hard neutral).',
  },
  {
    verdict: 'LEGIT',
    tell: 'Real public listing or live API',
    categories: ['mobile study apps', 'civic data', 'maps', 'open data'],
    smokingGun:
      'The pitch claims downloads/ratings or a working public API; the decisive receipt is a store-listing or API-response fetch (hard, supports) showing the exact numbers or live records claimed. Other receipts: repo with tests (hard neutral), CI status (hard neutral), founder comment (soft supports), live site (hard neutral).',
  },
];

export const GEN_SEEDS = [
  'flashcard app for competitive exams', 'hostel mess menu app', 'shared fridge expiry tracker', 'AI mock-interview coach',
  'expense splitter for flatmates', 'local bus live-tracking', 'second-hand textbook exchange', 'focus timer for study groups',
  'open-source icon set', 'accessibility checker for college websites', 'campus lost-and-found', 'recipe app for 3 ingredients',
  'freelance invoice chaser', 'micro-savings jar', 'busy-parent appointment planner', 'PDF worksheet generator for teachers',
  'plant watering rota for shared flats', 'podcast clip finder', 'library seat finder', 'lab report plotter',
];

/** Pick a blueprint at random, optionally preferring an answer. */
export function pickBlueprint(want?: string | null): { blueprint: GenBlueprint; seed: string } {
  const pool = want === 'LEGIT' || want === 'LARP' ? GEN_BLUEPRINTS.filter((b) => b.verdict === want) : GEN_BLUEPRINTS;
  const blueprint = pool[Math.floor(Math.random() * pool.length)] ?? GEN_BLUEPRINTS[0];
  const seed = GEN_SEEDS[Math.floor(Math.random() * GEN_SEEDS.length)] ?? GEN_SEEDS[0];
  return { blueprint, seed };
}
