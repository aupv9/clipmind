import { describe, it, expect } from "vitest";
import { truncate, formatRelativeTime, debounce } from "../../src/lib/utils";

describe("truncate", () => {
  it("returns string unchanged if under limit", () => {
    expect(truncate("hello", 10)).toBe("hello");
  });
  it("truncates and appends ellipsis", () => {
    expect(truncate("hello world", 5)).toBe("hello…");
  });
});

describe("formatRelativeTime", () => {
  it("returns 'just now' for very recent timestamps", () => {
    expect(formatRelativeTime(Date.now() - 5000)).toBe("just now");
  });
  it("returns seconds ago", () => {
    expect(formatRelativeTime(Date.now() - 30000)).toBe("30s ago");
  });
});

describe("debounce", () => {
  it("only calls function once after delay", async () => {
    let calls = 0;
    const fn = debounce(() => { calls++; }, 50);
    fn();
    fn();
    fn();
    await new Promise((r) => setTimeout(r, 100));
    expect(calls).toBe(1);
  });
});
