import { z } from "zod";
import { streamBhaiTurn } from "@/lib/agent/orchestrator";

const RequestSchema = z.object({ studentId: z.string().trim().min(1), message: z.string().trim().min(1), history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })).default([]), simulateFailure: z.boolean().optional().default(false) });
export async function POST(request: Request): Promise<Response> {
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const events = streamBhaiTurn(parsed.data);
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await events.next();
        if (next.done) { controller.close(); return; }
        controller.enqueue(new TextEncoder().encode(`${JSON.stringify(next.value)}\n`));
      } catch (error) {
        controller.enqueue(new TextEncoder().encode(`${JSON.stringify({ type: "error", error: error instanceof Error ? error.message : "Generation failed" })}\n`));
        controller.close();
      }
    },
    async cancel() { await events.return(undefined); },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
