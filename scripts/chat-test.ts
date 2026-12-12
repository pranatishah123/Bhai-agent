import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import type { TurnTrace } from "../lib/agent/orchestrator";

type Scenario = { studentId: string; subject: string; message: string };
const scenarios: Scenario[] = [
  { studentId: "rohan", subject: "Operating Systems", message: "How can I clear my ATKT in Operating Systems?" },
  { studentId: "ananya", subject: "Software Engineering", message: "How much should I study for Software Engineering?" },
];

async function main(): Promise<void> {
  const projectEnv = loadEnvConfig(process.cwd());
  if (!projectEnv.combinedEnv.PRIMARY_MODEL && !process.env.PRIMARY_MODEL) loadEnvConfig(resolve(process.cwd(), ".."), undefined, undefined, true);
  const { streamBhaiTurn } = await import("../lib/agent/orchestrator");

  for (const scenario of scenarios) {
    console.log(`\n=== ${scenario.studentId} / ${scenario.subject} ===`);
    let answer = "";
    let trace: TurnTrace | undefined;
    let failure: string | null = null;
    for await (const event of streamBhaiTurn({ studentId: scenario.studentId, message: scenario.message })) {
      if (event.type === "tool-step") console.log(`- ${event.name}: ${event.status}${event.status === "done" ? ` (${event.latencyMs?.toFixed(1)} ms, ok=${event.ok})` : ""}`);
      else if (event.type === "text") answer += event.text;
      else if (event.type === "trace") trace = event.trace;
      else if (event.type === "error") failure = event.message;
    }
    const actionCalls = trace?.toolsCalled.filter((call) => call.name === "mutate_study_plan_or_recommend_action") ?? [];
    console.log(`Action tool calls: ${actionCalls.length}`);
    actionCalls.forEach((call, index) => {
      console.log(`Action call ${index + 1}: ${call.ok ? "SUCCEEDED" : "FAILED"}`);
      console.log(`Raw args: ${JSON.stringify(call.args, null, 2)}`);
      if (!call.ok) console.log(`Exact validation/tool error: ${call.error ?? "No error detail recorded."}`);
    });
    if (failure) console.log(`Generation error: ${failure}`);
    console.log(`Answer: ${answer || "No answer was produced."}`);
  }
}

void main();
