import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api", () => ({ getMovement: vi.fn() }));
import { getMovement } from "./api";
import { cacheKey, cachedMovement, clearMovementCache, loadMovement, rememberMovement } from "./cache";

const detail = (name: string) => ({ movement: { name }, live: false, score_meaning: "" }) as never;
const ok = (name: string) => Promise.resolve({ ok: true, data: detail(name) }) as never;

beforeEach(() => {
  clearMovementCache();
  vi.mocked(getMovement).mockReset();
});

describe("movement cache", () => {
  it("keeps a progression for next time, per key and time signature", () => {
    rememberMovement("a", null, null, detail("home"));
    rememberMovement("a", "G", "6/8", detail("live"));
    expect((cachedMovement("a") as never as { movement: { name: string } }).movement.name).toBe("home");
    expect((cachedMovement("a", "G", "6/8") as never as { movement: { name: string } }).movement.name).toBe("live");
    expect(cachedMovement("a", "D", null)).toBeNull();
    expect(cacheKey("a", "G", null)).toBe("a|G|");
  });
  it("lets an old answer go", () => {
    rememberMovement("a", null, null, detail("home"), 1000);
    expect(cachedMovement("a", null, null, 1000 + 11 * 60 * 1000)).toBeNull();
  });
  it("asks the server once, then answers from the cache", async () => {
    vi.mocked(getMovement).mockReturnValue(ok("x"));
    await loadMovement("a");
    await loadMovement("a");
    expect(getMovement).toHaveBeenCalledTimes(1);
  });
  it("shares one request between callers asking together", async () => {
    vi.mocked(getMovement).mockReturnValue(ok("x"));
    await Promise.all([loadMovement("b"), loadMovement("b")]);
    expect(getMovement).toHaveBeenCalledTimes(1);
  });
  it("never keeps a refusal", async () => {
    vi.mocked(getMovement).mockReturnValue(Promise.resolve({ ok: false, status: 402, error: { message: "locked" } }) as never);
    await loadMovement("c");
    await loadMovement("c");
    expect(getMovement).toHaveBeenCalledTimes(2);
  });
});
