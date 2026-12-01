import { describe, expect, it } from "vitest";
import { formatBytes, percentUsed, relativeDay, studioHref } from "@/lib/library/format";

describe("library formatting", () => {
  it("formats sizes", () => {
    expect([formatBytes(0), formatBytes(900), formatBytes(1536), formatBytes(50_000), formatBytes(5 * 1024 * 1024)]).toEqual(["0 B", "900 B", "1.5 KB", "49 KB", "5.0 MB"]);
  });
  it("caps the usage bar", () => {
    expect([percentUsed(50, 200), percentUsed(500, 200), percentUsed(1, 0)]).toEqual([25, 100, 0]);
  });
  it("says how long ago in plain words, by the calendar in Nigerian time", () => {
    const now = new Date("2026-11-14T14:00:00Z"); // 15:00 in Lagos
    expect(relativeDay("2026-11-14T00:30:00Z", now)).toBe("Today");
    expect(relativeDay("2026-11-13T22:00:00Z", now)).toBe("Yesterday");
    expect(relativeDay("2026-11-11T08:00:00Z", now)).toBe("3 days ago");
    expect(relativeDay("2026-10-01T08:00:00Z", now)).toBe("1 Oct 2026");
  });
  it("gives the same answer whatever the machine's time zone (server and browser agree)", () => {
    // 23:30 UTC is already the next day in Lagos; a UTC server must not call it "Yesterday".
    expect(relativeDay("2026-11-13T23:30:00Z", new Date("2026-11-14T10:00:00Z"))).toBe("Today");
  });
  it("builds studio links that survive odd ids", () => {
    expect(studioHref("midi", "abc-123")).toBe("/midi?project=abc-123");
  });
});
