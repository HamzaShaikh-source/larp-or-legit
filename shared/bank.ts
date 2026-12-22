import type { GameCase, PanelLine } from './types';

const HOUSE: PanelLine = { model: 'House counsel', line: '' };

function c(
  id: string,
  founder: GameCase['founder'],
  venture: GameCase['venture'],
  deskNote: string,
  claims: string[],
  receipts: GameCase['receipts'],
  verdict: GameCase['verdict'],
  decisiveReceiptId: string,
  verdictWhy: string,
  advocate: string,
  skeptic: string,
): GameCase {
  return {
    id,
    origin: 'bank',
    deskNote,
    founder,
    venture,
    claims: claims.map((text, i) => ({ id: `C${i + 1}`, text, kind: (['code', 'live', 'traction'] as const)[i] ?? 'other' })),
    receipts,
    verdict,
    decisiveReceiptId,
    verdictWhy,
    panel: {
      advocate: { ...HOUSE, line: advocate },
      skeptic: { ...HOUSE, line: skeptic },
    },
  };
}

/** Hand-authored, solver-checked cases. Instant start + deterministic fallback if the AI pitch desk is slow or down. */
export const BANK_CASES: GameCase[] = [
  c(
    'bank-aura',
    { name: 'Maya Kapoor', handle: '@mayabuilds', role: 'Founder & CEO' },
    { name: 'AuraStudy', oneLiner: 'An AI tutor that turns any syllabus into a personalised lesson plan in 30 seconds.', category: 'EdTech' },
    'Submitted 3 days ago · solo founder · asks for an intro call',
    [
      '50,000 students across 12 countries use AuraStudy every week.',
      'Full-stack AI tutor with a custom retrieval pipeline and LMS integration.',
      'Invited into 12 university pilot programmes this semester.',
    ],
    [
      {
        id: 'A', source: 'github', sourceLabel: 'GitHub API · @mayabuilds/aura-study', label: 'Repository', artifact: '2 commits · 1 contributor · created 4 days ago',
        snippet: 'Both commits landed on the same evening: "initial commit" and "add README". The default branch holds 6 files: a static HTML landing page, a stylesheet, a form, and docs.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'B', source: 'github', sourceLabel: 'GitHub API · @mayabuilds/aura-study', label: 'Tests & pipeline', artifact: '0 test files · no CI · no backend code',
        snippet: 'A recursive tree scan finds no test directory, no workflow, and no server, model or retrieval code. The signup form posts to a mailto link — there is nothing to serve 50,000 weekly lessons.',
        weight: 'hard', polarity: 'contradicts',
      },
      {
        id: 'C', source: 'readme', sourceLabel: 'README.md · AuraStudy', label: 'Self-reported stats', artifact: '"Used by 50,000+ students" · no source cited',
        snippet: 'The README opens with "Trusted by 50,000 students in 12 countries" above a row of university logos typed as text. No analytics export, dashboard link or measurement method is given.',
        weight: 'soft', polarity: 'supports',
      },
      {
        id: 'D', source: 'github', sourceLabel: 'GitHub API · @mayabuilds', label: 'Account history', artifact: 'Created 4 days ago · 1 repo · 0 followers',
        snippet: '@mayabuilds is four days old and owns one repository. No other projects, releases, or public contributions appear on the account.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'E', source: 'doc', sourceLabel: 'Attached memo · "Pilot update" (self-written)', label: 'Pilot list', artifact: '"12 universities confirmed" · own template',
        snippet: 'A one-page memo repeats the pilot and traction numbers in the founder\'s own template. No university office, partner email or signed letter is attached.',
        weight: 'soft', polarity: 'supports',
      },
    ],
    'LARP', 'B',
    'Receipt B is the smoking gun: the repo has no backend, no tests and no model code, so it cannot run a tutor for 50,000 students. The 50,000 figure exists only in the founder\'s own README and memo.',
    'It\'s early! Every giant starts with a landing page — the vision and the 50k waitlist are clearly real.',
    'A mailto form and two commits. The only place 50,000 students exist is copy the founder wrote herself.',
  ),

  c(
    'bank-shelf',
    { name: 'Arjun Mehta', handle: '@arjunbuilds', role: 'Indie developer' },
    { name: 'ShelfSense', oneLiner: 'Open-source pantry tracker that stops shared-kitchen food from expiring unnoticed.', category: 'Open source' },
    'Submitted yesterday · 3 contributors · repo linked in bio',
    [
      'Cross-platform app with barcode scanning and expiry reminders.',
      'Live, installable web app at shelfsense.dev.',
      'Open source under MIT, with automated tests and tagged releases.',
    ],
    [
      {
        id: 'A', source: 'github', sourceLabel: 'GitHub API · @arjunbuilds/shelfsense', label: 'Repository', artifact: '142 commits · 3 contributors · MIT',
        snippet: 'The default branch is a TypeScript workspace with app source, a docs folder, issue templates and three tagged releases — the latest v1.4.0 published six days ago.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'B', source: 'github', sourceLabel: 'GitHub API · @arjunbuilds/shelfsense', label: 'Tests & CI', artifact: '38 test files · CI green on v1.4.0',
        snippet: 'GitHub Actions runs lint, unit tests and a Playwright smoke suite on every push. The latest run on main passed. Test files cover barcode parsing, expiry rules and the reminder queue.',
        weight: 'hard', polarity: 'supports',
      },
      {
        id: 'C', source: 'web', sourceLabel: 'Live fetch · shelfsense.dev', label: 'HTTP response', artifact: '200 OK · 0.6 s · PWA manifest loads',
        snippet: 'Title: "ShelfSense — stop food waste in your kitchen". The manifest and service worker load, and the public changelog links to the same v1.4.0 tag as the repo.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'D', source: 'readme', sourceLabel: 'README.md · ShelfSense', label: 'Project docs', artifact: 'Setup guide · 2 screenshots · contributing',
        snippet: 'Self-authored docs describe local setup, an architecture sketch and a contributing guide. The feature list matches the modules found in the repository tree.',
        weight: 'soft', polarity: 'neutral',
      },
      {
        id: 'E', source: 'social', sourceLabel: 'Campus showcase page · Open Source Fair', label: 'Demo table listing', artifact: 'ShelfSense listed · table 14',
        snippet: 'The fair\'s public schedule lists ShelfSense among the demo tables, credited to Arjun Mehta and two co-contributors, with a link to the same repository.',
        weight: 'soft', polarity: 'supports',
      },
    ],
    'LEGIT', 'B',
    'Receipt B settles it: 38 test files run in CI on every push and pass on the latest release. The repo, the live PWA and the v1.4.0 tag all line up, so the pitch holds up.',
    'Repo, releases, CI and a live PWA. This is what open source that ships actually looks like.',
    'Sure, but CI and a working web app? Everything here is self-contained and checks out. No notes.',
  ),

  c(
    'bank-flux',
    { name: 'Dylan Ruiz', handle: '@dylan_ships', role: 'Creator' },
    { name: 'FluxBoard', oneLiner: 'Open-source analytics dashboard that turns product events into one-screen funnels.', category: 'DevTools' },
    'Submitted 2 hours ago · asks: "can you share this with the other judges?"',
    [
      '4,800+ GitHub stars — one of the fastest-growing analytics repos this month.',
      'Built from scratch: real-time clustering, funnels and retention cohorts.',
      'Featured as DevTool of the Week.',
    ],
    [
      {
        id: 'A', source: 'github', sourceLabel: 'GitHub API · @dylan_ships/fluxboard', label: 'Repository stats', artifact: '3 stargazers · forked from dashboard-starter',
        snippet: 'The API reports 3 stars, 0 forks and the fork flag set to true: "fork of an open-source dashboard starter". A template credit banner is visible in the repository sidebar.',
        weight: 'hard', polarity: 'contradicts',
      },
      {
        id: 'B', source: 'github', sourceLabel: 'GitHub API · @dylan_ships/fluxboard', label: 'Commit history', artifact: '9 commits · all within 2 days',
        snippet: 'Commit messages read "scaffold", "rename brand", "tweak colours", "update readme". The tree contains no clustering, funnel or retention modules beyond the template\'s placeholder charts.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'C', source: 'readme', sourceLabel: 'README.md · FluxBoard', label: 'Self-reported badges', artifact: '"4.8k ★" badge → static shields.io image',
        snippet: 'The stars badge is an image with a hard-coded number, not linked to the repo. It shows 4.8k stars while the repo itself sits at 3.',
        weight: 'soft', polarity: 'supports',
      },
      {
        id: 'D', source: 'github', sourceLabel: 'GitHub API · @dylan_ships', label: 'Account history', artifact: 'Created 5 days ago · 1 repo · 0 followers',
        snippet: 'A five-day-old account whose only repository is the fork. No other projects, releases or public contributions are attached to it.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'E', source: 'social', sourceLabel: 'Post by founder · cropped screenshot', label: 'Star count image', artifact: '"we hit 4.8k" · repo name cut off',
        snippet: 'A cropped screenshot of a repository header with the name and org avatar outside the frame. The caption says "we hit 4.8k stars" — it cannot be tied to this repository.',
        weight: 'soft', polarity: 'supports',
      },
    ],
    'LARP', 'A',
    'Receipt A is the smoking gun: GitHub\'s API reports 3 stargazers and a fork of a starter template — not 4,800 stars on a repo built from scratch. The 4.8k badge is a hard-coded image.',
    'Every star on that README badge says 4.8k. You don\'t get that kind of traction on a template.',
    'GitHub says 3 stars and "forked from dashboard-starter". The 4.8k number is an image file.',
  ),

  c(
    'bank-tiffin',
    { name: 'Ishita Rao', handle: '@ishita_dev', role: 'Student developer' },
    { name: 'TiffinTrack', oneLiner: 'Group ordering for hostel tiffin services — one sheet, one cut-off time, no 40-message polls.', category: 'Campus' },
    'Submitted today · pilot running in two hostel blocks',
    [
      'Live at tiffintrack.in and running in two hostel blocks.',
      'Next.js + Postgres with order cut-off automation and UPI reconciliation.',
      'Processes 180+ orders a week for paying students.',
    ],
    [
      {
        id: 'A', source: 'web', sourceLabel: 'Live fetch · tiffintrack.in', label: 'HTTP response', artifact: '200 OK · 0.8 s · sign-in page renders',
        snippet: 'The site loads a sign-in screen titled "TiffinTrack — Block 7 & Block 9". Next.js assets serve from the domain; there is no waitlist, parking or placeholder copy.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'B', source: 'github', sourceLabel: 'GitHub API · @ishita_dev/tiffintrack', label: 'Repository', artifact: '97 commits · 24 test files · CI passing',
        snippet: 'A TypeScript monorepo with a Next.js app, SQL migrations and a scheduled cut-off worker. CI runs on Node 22 and the latest run on main passed.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'C', source: 'billing', sourceLabel: 'UPI settlement summary · merchant bank PDF', label: 'Settlements', artifact: '188 orders · ₹41,360 settled · 7 days',
        snippet: 'A bank-issued settlement summary shows 188 order-linked UPI credits to the registered merchant name in seven days. The order IDs match the app\'s public receipt log.',
        weight: 'hard', polarity: 'supports',
      },
      {
        id: 'D', source: 'social', sourceLabel: 'Reddit comment · r/hostels', label: 'Founder answer', artifact: '"about 180 orders a week"',
        snippet: 'Asked "how\'s it going?", the founder replies that they are "doing about 180 orders a week". Self-reported, and consistent with the bank settlement total.',
        weight: 'soft', polarity: 'supports',
      },
      {
        id: 'E', source: 'web', sourceLabel: 'Status page · tiffintrack.in/status', label: 'Cut-off job log', artifact: '14 / 14 daily 21:30 IST cut-offs ran',
        snippet: 'A public status page lists the last 14 scheduled cut-off jobs as completed, each locking orders for the next day.',
        weight: 'hard', polarity: 'neutral',
      },
    ],
    'LEGIT', 'C',
    'Receipt C settles it: an independent bank settlement summary shows 188 order-linked UPI credits in a week, matching the app\'s receipt log. Code, CI and the live cut-off worker all corroborate it.',
    '188 settled orders on a bank statement beats any pitch deck. This one is real.',
    'I wanted to doubt the order count, but the UPI settlement summary is independent and adds up.',
  ),

  c(
    'bank-nimbus',
    { name: 'Owen Park', handle: '@owenbuilds', role: 'Founder' },
    { name: 'NimbusNotes', oneLiner: 'AI meeting notes that turn every standup into searchable decisions.', category: 'Productivity' },
    'Submitted 1 hour ago · "backed by top funds"',
    [
      'Raised a $1.2M pre-seed from two Silicon Valley funds.',
      '3,000 teams joined the beta waitlist after one launch post.',
      'Works with Zoom, Meet and Teams out of the box.',
    ],
    [
      {
        id: 'A', source: 'web', sourceLabel: 'Landing page · nimbusnotes.co', label: 'Marketing copy', artifact: '"Backed by $1.2M pre-seed" · no investor named',
        snippet: 'The one-pager repeats the funding and 3,000-team waitlist claims in large type. No investor names, press links, filings or waitlist counter appear anywhere on the page.',
        weight: 'soft', polarity: 'supports',
      },
      {
        id: 'B', source: 'registry', sourceLabel: 'Companies registry · Nimbus Labs Pvt Ltd', label: 'Incorporation & filings', artifact: 'Incorporated 3 weeks ago · no funding filings',
        snippet: 'The registry extract lists one director and a nominal share capital. No share allotment, investor entry or filing matches a $1.2M round; the company has filed no allotment return.',
        weight: 'hard', polarity: 'contradicts',
      },
      {
        id: 'C', source: 'github', sourceLabel: 'GitHub API · @owenbuilds/nimbus-notes', label: 'Repository', artifact: '21 commits · 0 test files · 1 calendar provider',
        snippet: 'A Next.js app with an OAuth scaffold for one calendar provider. Zoom, Meet and Teams are listed as TODO comments in the README, not implemented integrations.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'D', source: 'doc', sourceLabel: 'Email crop · "Investor update"', label: 'Message from founder', artifact: '"the wire is on the way"',
        snippet: 'A cropped email from the founder\'s own address says "the wire is on the way". No bank, law firm or investor address is visible, and the crop shows no date.',
        weight: 'soft', polarity: 'supports',
      },
      {
        id: 'E', source: 'web', sourceLabel: 'Live fetch · nimbusnotes.co', label: 'HTTP response', artifact: '200 OK · 0.9 s · waitlist form only',
        snippet: 'The page renders a waitlist form and a mock product screenshot. The form posts to a hosted form service; there is no workspace sign-in or app behind the domain.',
        weight: 'hard', polarity: 'neutral',
      },
    ],
    'LARP', 'B',
    'Receipt B is the smoking gun: the companies registry shows a three-week-old company with one director and no funding filings. A $1.2M round leaves a paper trail; this one has none.',
    'Early-stage companies keep rounds quiet all the time. The landing page and email say the wire is coming.',
    'A $1.2M round that appears in no filing, no bank and only the founder\'s own copy? That\'s a LARP.',
  ),

  c(
    'bank-namma',
    { name: 'Kavya Iyer', handle: '@kavya_builds', role: 'Civic technologist' },
    { name: 'NammaAir', oneLiner: 'Crowd-sourced air-quality map for Indian cities, built on open sensor data and a public API.', category: 'Civic tech' },
    'Submitted 5 hours ago · open data · public API',
    [
      'Public API and dashboard aggregating 200+ open air-quality sensor feeds.',
      'Live at nammaair.org with an open API at /api/stations.',
      'Fully open source with documentation, tests and a public roadmap.',
    ],
    [
      {
        id: 'A', source: 'web', sourceLabel: 'Live fetch · nammaair.org/api/stations', label: 'API response', artifact: '200 OK · 214 stations · 11 cities',
        snippet: 'The API returns 214 station records with sensor ids, coordinates and last-reading timestamps. Every source field points to a public CPCB feed. The dashboard renders the same 214 pins.',
        weight: 'hard', polarity: 'supports',
      },
      {
        id: 'B', source: 'github', sourceLabel: 'GitHub API · @kavya_builds/nammaair', label: 'Repository', artifact: '176 commits · 41 test files · AGPL-3.0',
        snippet: 'The tree holds an ingestion worker, the API server, a React dashboard and a docs site. Forty-one test files cover the normalisers and the stations endpoint.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'C', source: 'github', sourceLabel: 'GitHub Actions · nammaair CI', label: 'Latest run', artifact: 'Green · Node 22 · 3m 12s',
        snippet: 'The workflow runs lint, 41 unit tests and an ingest smoke test on every push. The latest run on main passed; the repo is public with two contributors.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'D', source: 'doc', sourceLabel: 'Docs site · nammaair.org/docs', label: 'Roadmap', artifact: 'Public roadmap with linked milestones',
        snippet: 'Self-authored docs list source connectors with checkboxes that match the repository\'s open milestones. The documented endpoint matches the live API response.',
        weight: 'soft', polarity: 'neutral',
      },
      {
        id: 'E', source: 'social', sourceLabel: 'Civic tech wiki · city open-data group', label: 'Community listing', artifact: 'Listed among 14 regional air tools',
        snippet: 'A volunteer-run wiki lists NammaAir among 14 regional air-quality tools and links to the dashboard and repository.',
        weight: 'soft', polarity: 'supports',
      },
    ],
    'LEGIT', 'A',
    'Receipt A settles it: the public API answers with 214 live station records across 11 cities and every source traces to an open feed. The repo, CI and docs back the same claim.',
    '214 stations returning live JSON right now. You can literally curl the claim.',
    'The strongest kind of receipt: I queried the endpoint myself and it answers with 214 real stations.',
  ),

  c(
    'bank-quanta',
    { name: 'Sofia Lund', handle: '@sofialund', role: 'Maintainer' },
    { name: 'QuantaUI', oneLiner: 'A themeable component library trusted by 12,000 developers, with 800+ ready blocks.', category: 'Developer tools' },
    'Submitted 20 minutes ago · claims "top 1% OSS"',
    [
      'QuantaUI has 12,000+ GitHub stars and 140 contributors.',
      '800+ accessible components, each with docs and tests.',
      'Top 1% open-source project of 2026.',
    ],
    [
      {
        id: 'A', source: 'github', sourceLabel: 'GitHub API · @sofialund/quanta-ui', label: 'Repository stats', artifact: '112 stars · 1 contributor · 24 commits',
        snippet: 'The API reports 112 stargazers, 0 forks and a single contributor across 24 commits since the repo was created five weeks ago. No organisation owns the repository.',
        weight: 'hard', polarity: 'contradicts',
      },
      {
        id: 'B', source: 'github', sourceLabel: 'GitHub API · @sofialund/quanta-ui', label: 'Tree & tests', artifact: '31 components · 2 accessibility test files',
        snippet: 'The tree holds 31 components, each with a demo page, and two test files that check keyboard focus on dialogs. A recursive scan finds no 800-component catalogue.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'C', source: 'social', sourceLabel: 'Cropped screenshot · posted by founder', label: 'Star badge image', artifact: '"12k stars" · repo name cut off',
        snippet: 'A cropped repository header showing 12k stars. The organisation avatar, repository name and sidebar are outside the frame, so the image cannot be attributed to QuantaUI.',
        weight: 'soft', polarity: 'supports',
      },
      {
        id: 'D', source: 'doc', sourceLabel: 'Substack post · founder\'s account', label: '"Top 1% OSS 2026"', artifact: 'Roundup written by the founder',
        snippet: 'A post from the founder\'s own account lists QuantaUI in a "Top 1% OSS" roundup. No judging panel, criteria, date of assessment or third-party link is named.',
        weight: 'soft', polarity: 'supports',
      },
      {
        id: 'E', source: 'web', sourceLabel: 'npm registry · quanta-ui', label: 'Package', artifact: 'Exists · v0.3.1 · published 3 weeks ago',
        snippet: 'The package is real and three weeks old. Its README matches the repo; download counts are below the public display threshold.',
        weight: 'hard', polarity: 'neutral',
      },
    ],
    'LARP', 'A',
    'Receipt A is the smoking gun: GitHub reports 112 stars, one contributor and 24 commits — not 12,000 stars and 140 contributors. The 12k badge is a cropped screenshot of an unnamed repo.',
    '12,000 stars is huge! The screenshot clearly shows the badge and the Substack calls it top 1%.',
    'GitHub\'s own API says 112 stars and one contributor. The 12k screenshot has no repo name on it.',
  ),

  c(
    'bank-sawaal',
    { name: 'Rohan Kulkarni', handle: '@rohank_dev', role: 'Solo developer' },
    { name: 'Sawaal', oneLiner: 'Spaced-repetition flashcards for Indian competitive exams, built for one-handed revision on the bus.', category: 'EdTech' },
    'Submitted 4 hours ago · store listing linked in bio',
    [
      'Available on the Play Store with 10,000+ downloads.',
      'Offline-first Android app with a custom SM-2 scheduler and 6,000 curated cards.',
      'Rated 4.6 stars from 800+ Play Store reviews.',
    ],
    [
      {
        id: 'A', source: 'web', sourceLabel: 'Play Store listing · Sawaal: Exam Flashcards', label: 'Store listing', artifact: '10,000+ downloads · 4.6★ from 812 reviews',
        snippet: 'The public listing by "Sawaal Learning" shows 10,000+ downloads, 4.6 stars from 812 reviews, a privacy-policy link on sawaal.app, and an update pushed four days ago.',
        weight: 'hard', polarity: 'supports',
      },
      {
        id: 'B', source: 'github', sourceLabel: 'GitHub API · @rohank_dev/sawaal', label: 'Repository', artifact: '231 commits · 52 test files · CI passing',
        snippet: 'A Kotlin and Jetpack Compose tree with a scheduler module, a seeded card-bank JSON and 52 test files. CI runs unit tests and a release build on every push.',
        weight: 'hard', polarity: 'neutral',
      },
      {
        id: 'C', source: 'social', sourceLabel: 'Reddit thread · r/Indian_Academia', label: 'Founder comments', artifact: '"went from 0 to 14k learners"',
        snippet: 'In a builder thread the founder shares that Sawaal "went from 0 to 14k learners". Self-reported, and roughly consistent with the store listing\'s download bracket.',
        weight: 'soft', polarity: 'supports',
      },
      {
        id: 'D', source: 'web', sourceLabel: 'Live fetch · sawaal.app', label: 'HTTP response', artifact: '200 OK · privacy policy + weekly changelog',
        snippet: 'The site loads with a privacy policy dated this month, a support email and a changelog with weekly releases. No waitlist or pricing placeholder appears.',
        weight: 'hard', polarity: 'neutral',
      },
    ],
    'LEGIT', 'A',
    'Receipt A settles it: the public Play Store listing shows 10,000+ downloads and 4.6 stars from 812 reviews. The repo\'s 52 test files and the live site corroborate the rest.',
    'A live store listing with 812 reviews, 52 test files and weekly changelogs. This is a shipper.',
    'I checked the listing: 10,000+ downloads and 812 reviews is right there in public.',
  ),
];

export function findBankCase(id: string): GameCase | null {
  return BANK_CASES.find((b) => b.id === id) ?? null;
}
