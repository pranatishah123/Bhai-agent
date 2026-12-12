import { z } from "zod";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createResponseCacheKey, ResponseCache } from "@/lib/agent/cache";
import { streamBhaiTurn, type TurnEvent, type TurnTrace } from "@/lib/agent/orchestrator";

const RequestSchema = z.object({ studentId: z.string().trim().min(1), message: z.string().trim().min(1), history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })).default([]), simulateFailure: z.boolean().optional().default(false) });
type CacheEvent = Exclude<TurnEvent, { type: "trace" | "error" }>;
const responseCache = new ResponseCache<CacheEvent, TurnTrace>(60_000, 50);

async function databaseContents(): Promise<string> {
  try {
    return await readFile(path.join(process.cwd(), "data", "db.json"), "utf8");
  } catch {
    return "";
  }
}

async function* replayCached(entry: { events: CacheEvent[]; trace: TurnTrace }): AsyncGenerator<TurnEvent> {
  const started = performance.now();
  for (const event of entry.events) {
    if (event.type === "text") await new Promise((resolve) => setTimeout(resolve, 20));
    yield event;
  }
  yield { type: "trace", trace: { ...entry.trace, cacheHit: true, totalLatencyMs: performance.now() - started, tokenUsage: null, estimatedCostUsd: null } };
}

export async function POST(request: Request): Promise<Response> {
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const input = parsed.data;
  const cacheAllowed = input.history.length === 0
    && !input.simulateFailure
    && process.env.SIMULATE_PRIMARY_FAILURE !== "true"
    && process.env.SIMULATE_FAILURE !== "1";
  const dbContents = cacheAllowed ? await databaseContents() : "";
  const key = cacheAllowed ? createResponseCacheKey(input.studentId, input.message, dbContents) : "";
  const cached = cacheAllowed ? responseCache.get(key) : undefined;
  const storedEvents: CacheEvent[] = [];
  let hadError = false;
  let finalTrace: TurnTrace | undefined;
  let events: AsyncGenerator<TurnEvent>;
  const body = new ReadableStream<Uint8Array>({
    start() {
      events = cached ? replayCached(cached) : streamBhaiTurn(input);
    },
    async pull(controller) {
      const encoder = new TextEncoder();
      const send = (event: TurnEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        const next = await events.next();
        if (next.done) {
          if (cacheAllowed && !cached && !hadError && finalTrace && !finalTrace.fallbackTriggered) responseCache.set(key, { events: storedEvents, trace: finalTrace });
          controller.close();
          return;
        }
        const event = next.value;
        if (event.type === "error") hadError = true;
        if (event.type === "trace") finalTrace = event.trace;
        else if (event.type !== "error" && !cached) storedEvents.push(event);
        send(event);
      } catch (error) {
        send({ type: "error", message: error instanceof Error ? error.message : "Generation failed" });
        controller.close();
      }
    },
    async cancel() { await events.return?.(undefined); },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
