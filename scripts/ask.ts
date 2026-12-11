import { z } from "zod";

const EventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("tool-step"), name: z.string(), status: z.enum(["running", "done"]), latencyMs: z.number().optional(), ok: z.boolean().optional() }),
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("action-cards"), cards: z.array(z.unknown()) }),
  z.object({ type: z.literal("trace"), trace: z.record(z.string(), z.unknown()) }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

function printLine(line: string): void {
  if (!line.trim()) return;
  const parsed = EventSchema.safeParse(JSON.parse(line) as unknown);
  if (!parsed.success) {
    console.log(`Unrecognized stream event: ${line}`);
    return;
  }
  const event = parsed.data;
  if (event.type === "tool-step") {
    const duration = event.latencyMs === undefined ? "" : ` (${event.latencyMs.toFixed(1)} ms)`;
    console.log(`Tool ${event.name}: ${event.status}${event.ok === undefined ? "" : `, ok=${event.ok}`}${duration}`);
  } else if (event.type === "text") process.stdout.write(event.text);
  else if (event.type === "action-cards") console.log(`\nAction cards:\n${JSON.stringify(event.cards, null, 2)}`);
  else if (event.type === "trace") console.log(`\nTrace:\n${JSON.stringify(event.trace, null, 2)}`);
  else console.log(`\nError: ${event.message}`);
}

async function main(): Promise<void> {
  const simulateFailure = process.argv.includes("--simulate-failure") || process.env.SIMULATE_FAILURE === "1";
  const response = await fetch("http://localhost:3000/api/bhai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentId: "rohan", message: "How can I clear my ATKT in Operating Systems?", history: [], simulateFailure }),
  });
  if (!response.ok) throw new Error(`Bhai request failed (${response.status}): ${await response.text()}`);
  if (!response.body) throw new Error("Bhai response had no stream body.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  while (true) {
    const { done, value } = await reader.read();
    if (value) pending += decoder.decode(value, { stream: true });
    const lines = pending.split(/\r?\n/);
    pending = lines.pop() ?? "";
    for (const line of lines) printLine(line);
    if (done) break;
  }
  pending += decoder.decode();
  if (pending) printLine(pending);
}

void main();
