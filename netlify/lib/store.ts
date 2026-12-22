import { getStore } from '@netlify/blobs';

// Netlify Blobs is strongly consistent and needs no setup on Netlify. An in-memory map keeps
// unit tests and bare `vite` dev functional (per warm instance) if Blobs is unavailable.
const memory = new Map<string, string>();
let blobBroken = false;

function store() {
  // Strong consistency matters: stats and the pool index are read-modify-write records.
  // Eventual reads made counters lose updates on the live deployment.
  try {
    return getStore({ name: 'larp-or-legit', consistency: 'strong' });
  } catch {
    return getStore('larp-or-legit');
  }
}

export async function putJson(key: string, value: unknown): Promise<boolean> {
  const payload = JSON.stringify(value);
  memory.set(key, payload);
  if (blobBroken) return false;
  try {
    await store().set(key, payload);
    return true;
  } catch (err) {
    blobBroken = true;
    console.error('blobs set failed', err instanceof Error ? err.message : err);
    return false;
  }
}

export async function getJson<T>(key: string): Promise<T | null> {
  if (!blobBroken) {
    try {
      const value = await store().get(key, { type: 'json' });
      if (value) return value as T;
    } catch (err) {
      console.error('blobs get failed', err instanceof Error ? err.message : err);
    }
  }
  const raw = memory.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
