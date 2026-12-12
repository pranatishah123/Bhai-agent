import { describe, expect, it } from "vitest";
import { createResponseCacheKey, ResponseCache } from "@/lib/agent/cache";

describe("response cache", () => {
  it("normalizes the message when creating a key", () => {
    expect(createResponseCacheKey("rohan", "  PLAN   OS\nTODAY ", "db"))
      .toBe(createResponseCacheKey("rohan", "plan os today", "db"));
  });

  it("expires entries after the TTL", () => {
    let now = 100;
    const cache = new ResponseCache<string, string>(60, 50, () => now);
    cache.set("key", { events: ["text"], trace: "trace" });
    expect(cache.get("key")).toEqual({ events: ["text"], trace: "trace" });
    now = 160;
    expect(cache.get("key")).toBeUndefined();
  });

  it("uses the database contents hash to invalidate changed data", () => {
    const firstKey = createResponseCacheKey("rohan", "plan OS", '{"tasks":[]}');
    const changedKey = createResponseCacheKey("rohan", "plan OS", '{"tasks":["new"]}');
    const cache = new ResponseCache<string, string>();
    cache.set(firstKey, { events: ["old"], trace: "trace" });
    expect(changedKey).not.toBe(firstKey);
    expect(cache.get(changedKey)).toBeUndefined();
  });
});
