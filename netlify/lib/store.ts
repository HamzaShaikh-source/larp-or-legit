import { getStore } from '@netlify/blobs';

// Netlify Blobs is strongly consistent and needs no setup on Netlify. An in-memory map keeps
// unit tests and bare `vite` dev functional (per warm instance) if Blobs is unavailable.
const memory = new Map<string, string>();
let blobBroken = false;

function store() {
  // Strong consistency matters: stats, the pool index and the leaderboard are
  // read-modify-write records. Eventual reads made counters lose updates on the live deployment.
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

export interface UpdateOutcome<T> {
  value: T;
  /** true = written to Blobs; false = kept in memory only (Blobs already marked unavailable) */
  persisted: boolean;
  attempts: number;
}

function parseRaw<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Read-modify-write with compare-and-swap. Reads the blob with its ETag, applies `mutate`, then
 * writes with `onlyIfMatch` (or `onlyIfNew` for the first write). If another writer changed the
 * blob in between, Blobs rejects the write (`modified: false`) and the cycle retries against the
 * fresh value, so two finishes at the same moment merge instead of overwriting each other.
 */
export async function updateJson<T>(
  key: string,
  mutate: (current: T | null) => T,
  maxAttempts = 24,
): Promise<UpdateOutcome<T>> {
  if (blobBroken) {
    const next = mutate(parseRaw<T>(memory.get(key)));
    memory.set(key, JSON.stringify(next));
    return { value: next, persisted: false, attempts: 1 };
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await store().getWithMetadata(key, { type: 'text' });
    const current = res ? parseRaw<T>(res.data) : null;
    let etag = res?.etag;
    if (res && !etag) {
      // Some local dev Blob servers omit the ETag on GET; check a metadata (HEAD) read before
      // giving up on compare-and-swap.
      try {
        etag = (await store().getMetadata(key))?.etag;
      } catch {
        etag = undefined;
      }
    }
    const next = mutate(current);
    if (res && !etag) {
      // The local sandbox exposes no ETag at all, so no precondition can match. Write under
      // strong consistency without one so dev stays usable. Netlify's Blobs service always
      // returns an ETag, so production writes take the compare-and-swap path below.
      await store().set(key, JSON.stringify(next));
      memory.set(key, JSON.stringify(next));
      return { value: next, persisted: true, attempts: attempt };
    }
    const write = etag
      ? await store().set(key, JSON.stringify(next), { onlyIfMatch: etag })
      : await store().set(key, JSON.stringify(next), { onlyIfNew: true });
    if (write.modified) {
      memory.set(key, JSON.stringify(next));
      return { value: next, persisted: true, attempts: attempt };
    }
    // Another writer won the race. Back off a little, re-read and merge into the new record.
    if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, Math.min(20, attempt * 2)));
  }
  throw new Error(`Blob ${key} stayed contested after ${maxAttempts} attempts`);
}
