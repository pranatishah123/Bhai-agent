import { createHash } from "node:crypto";

export type ResponseCacheEntry<Event, Trace> = { events: Event[]; trace: Trace };

type CacheRecord<Event, Trace> = { value: ResponseCacheEntry<Event, Trace>; expiresAt: number };

export class ResponseCache<Event, Trace> {
  private readonly entries = new Map<string, CacheRecord<Event, Trace>>();

  constructor(private readonly ttlMs = 60_000, private readonly maxEntries = 50, private readonly now: () => number = Date.now) {}

  get(key: string): ResponseCacheEntry<Event, Trace> | undefined {
    const record = this.entries.get(key);
    if (!record) return undefined;
    if (record.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return record.value;
  }

  set(key: string, value: ResponseCacheEntry<Event, Trace>): void {
    this.entries.delete(key);
    while (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      this.entries.delete(oldestKey);
    }
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
  }
}

export function createResponseCacheKey(studentId: string, message: string, dbContents: string): string {
  const normalizedMessage = message.trim().toLowerCase().replace(/\s+/g, " ");
  const dbHash = createHash("sha256").update(dbContents).digest("hex");
  return `${studentId}:${normalizedMessage}:${dbHash}`;
}
