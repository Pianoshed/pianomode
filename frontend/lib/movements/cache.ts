/** A small client cache for progressions, so one opens at once the second time and can be warmed
 *  before it is opened. Published progressions are frozen snapshots, so a few minutes of caching
 *  is safe. Only successful answers are kept; a refusal (the free version's locks) never is. */

import type { ApiResult } from "@/lib/api";
import { type MovementDetail, getMovement } from "./api";

const TTL_MS = 10 * 60 * 1000;
const STORE = "ks-movement-v1:";
const mem = new Map<string, { at: number; data: MovementDetail }>();
const inflight = new Map<string, Promise<ApiResult<MovementDetail>>>();

export const cacheKey = (slug: string, key?: string | null, meter?: string | null): string => `${slug}|${key ?? ""}|${meter ?? ""}`;

function fromSession(k: string): { at: number; data: MovementDetail } | null {
  try {
    const raw = typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(STORE + k);
    return raw ? (JSON.parse(raw) as { at: number; data: MovementDetail }) : null;
  } catch {
    return null;
  }
}

/** What we already have for this progression, or null. */
export function cachedMovement(slug: string, key?: string | null, meter?: string | null, now = Date.now()): MovementDetail | null {
  const k = cacheKey(slug, key, meter);
  const hit = mem.get(k) ?? fromSession(k);
  if (!hit || now - hit.at > TTL_MS) return null;
  mem.set(k, hit);
  return hit.data;
}

export function rememberMovement(slug: string, key: string | null | undefined, meter: string | null | undefined, data: MovementDetail, now = Date.now()): void {
  const k = cacheKey(slug, key, meter);
  mem.set(k, { at: now, data });
  if (key || meter) return; // variants stay in memory only; the reviewed version is the one worth keeping
  try {
    sessionStorage.setItem(STORE + k, JSON.stringify({ at: now, data }));
  } catch {
    /* storage full or unavailable: memory is enough */
  }
}

/** Fetch, using the cache, and share one request between callers who ask at the same time. */
export function loadMovement(slug: string, key?: string | null, meter?: string | null): Promise<ApiResult<MovementDetail>> {
  const hit = cachedMovement(slug, key, meter);
  if (hit) return Promise.resolve({ ok: true as const, data: hit } as ApiResult<MovementDetail>);
  const k = cacheKey(slug, key, meter);
  const pending = inflight.get(k);
  if (pending) return pending;
  const p = getMovement(slug, key ?? undefined, meter ?? undefined).then((r) => {
    inflight.delete(k);
    if (r.ok) rememberMovement(slug, key, meter, r.data);
    return r;
  });
  inflight.set(k, p);
  return p;
}

/** Warm the cache for a progression the person is likely to open. Quiet: never on a slow or
 *  data-saving connection, and errors are ignored. */
export function prefetchMovement(slug: string): void {
  const conn = (typeof navigator === "undefined" ? undefined : (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection);
  if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "")) return;
  void loadMovement(slug).catch(() => undefined);
}

export function clearMovementCache(): void {
  mem.clear();
  inflight.clear();
}
