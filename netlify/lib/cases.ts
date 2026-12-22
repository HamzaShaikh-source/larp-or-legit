import type { DeskStats, GameCase } from '../../shared/types';
import { BANK_CASES } from '../../shared/bank';
import { getJson, putJson } from './store';

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function emptyStats(): DeskStats {
  return { day: today(), generated: 0, verified: 0, rejected: 0, shifts: 0, calls: 0 };
}

export async function readStats(): Promise<DeskStats> {
  const stored = await getJson<DeskStats>('meta/stats');
  if (!stored || stored.day !== today()) return emptyStats();
  return { ...emptyStats(), ...stored, day: today() };
}

export async function bumpStats(patch: Partial<Omit<DeskStats, 'day'>>): Promise<DeskStats> {
  const stats = await readStats();
  for (const key of ['generated', 'verified', 'rejected', 'shifts', 'calls'] as const) {
    const delta = patch[key];
    if (typeof delta === 'number' && Number.isFinite(delta)) {
      stats[key] = Math.max(0, (stats[key] || 0) + delta);
    }
  }
  await putJson('meta/stats', stats);
  return stats;
}

export async function poolIndex(): Promise<string[]> {
  const ids = await getJson<string[]>('pool/index');
  return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
}

export async function caseFromPool(id: string): Promise<GameCase | null> {
  const c = await getJson<GameCase>(`pool/${id}`);
  return c && typeof c === 'object' && Array.isArray(c.receipts) ? c : null;
}

export async function addToPool(c: GameCase): Promise<void> {
  await putJson(`pool/${c.id}`, c);
  const ids = await poolIndex();
  if (!ids.includes(c.id)) {
    ids.push(c.id);
    // Keep the shared pool bounded so the desk never grows an unbounded free-tier blob store.
    const kept = ids.slice(-36);
    await putJson('pool/index', kept);
  }
}

export async function findCase(id: string): Promise<GameCase | null> {
  const bank = BANK_CASES.find((b) => b.id === id);
  if (bank) return bank;
  return caseFromPool(id);
}

export async function randomPoolCase(exclude: string[]): Promise<GameCase | null> {
  const ids = (await poolIndex()).filter((id) => !exclude.includes(id));
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  for (const id of ids.slice(0, 4)) {
    const c = await caseFromPool(id);
    if (c) return c;
  }
  return null;
}
