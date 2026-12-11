import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";

async function main(): Promise<void> {
  const projectEnv = loadEnvConfig(process.cwd());
  if (!projectEnv.combinedEnv.PRIMARY_MODEL && !process.env.PRIMARY_MODEL) loadEnvConfig(resolve(process.cwd(), ".."), undefined, undefined, true);
  const { streamBhaiTurn } = await import("../lib/agent/orchestrator");
  let answer = "";
  let trace: unknown;
  let failure: string | null = null;
  console.log("Tool steps:");
  for await (const event of streamBhaiTurn({ studentId: "rohan", message: "How can I clear my ATKT in Operating Systems?" })) {
    if (event.type === "tool-step") console.log(`- ${event.name}: ${event.status}${event.status === "done" ? ` (${event.latencyMs?.toFixed(1)} ms, ok=${event.ok})` : ""}`);
    else if (event.type === "text") answer += event.text;
    else if (event.type === "action-cards") console.log(`Action cards: ${JSON.stringify(event.cards)}`);
    else if (event.type === "trace") trace = event.trace;
    else failure = event.message;
  }
  console.log("\nFinal answer:\n" + (answer || "No answer was produced."));
  if (failure) console.log(`Generation error: ${failure}`);
  console.log("\nTrace:\n" + JSON.stringify(trace, null, 2));
  if (failure) process.exitCode = 1;
}

void main();
