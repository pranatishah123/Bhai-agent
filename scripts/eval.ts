import { setTimeout as delay } from "node:timers/promises";
import { streamBhaiTurn, type TurnTrace } from "../lib/agent/orchestrator";
import { seed } from "../data/seed";
import { writeDb } from "../lib/db/store";

type EvalCase = { name: string; studentId: string; message: string; expectedTools: string[]; forbiddenTools?: string[] };
const cases: EvalCase[] = [
  { name: "rohan ATKT plan", studentId: "rohan", message: "How can I clear my ATKT in Operating Systems?", expectedTools: ["get_student_progress", "get_weak_topics", "get_agent_artifacts", "get_study_plan", "ask_uzi"] },
  { name: "rohan eligibility", studentId: "rohan", message: "Am I eligible if I have 2 ATKTs?", expectedTools: ["ask_uzi"] },
  { name: "rohan saved work", studentId: "rohan", message: "What notes or Kabir packs have I already made for Operating Systems?", expectedTools: ["get_agent_artifacts"] },
  { name: "rohan weaknesses", studentId: "rohan", message: "Where am I weak right now and what should I fix first?", expectedTools: ["get_weak_topics"] },
  { name: "rohan 3 day plan", studentId: "rohan", message: "Plan my next 3 days for Operating Systems", expectedTools: ["get_study_plan", "get_weak_topics"] },
  { name: "rohan Deadlocks questions", studentId: "rohan", message: "Generate important questions for Deadlocks", expectedTools: ["ask_kabir"] },
  { name: "ananya Normalization", studentId: "ananya", message: "I don't understand Normalization, explain it", expectedTools: ["ask_lilic"] },
  { name: "aarav study amount", studentId: "aarav", message: "How much should I study for Data Structures?", expectedTools: ["get_student_progress", "get_study_plan"] },
];
type ToolCall = { name: string; args?: unknown; ok?: boolean };
type CallRecord = { name: string; output: unknown };
function extractNumbers(text: string): number[] {
  const cleaned = text.replace(/\b\d{1,2}[:/]\d{1,2}(?:[:/]\d{2,4})?\b/g, " ").replace(/\b(?:19|20)\d{2}\b/g, " ");
  const patterns = [/(\d+(?:\.\d+)?)\s*%/g, /(\d+(?:\.\d+)?)\s+(?:pages?|papers?|sets?|hours?)\b/gi];
  const found: number[] = [];
  for (const pattern of patterns) for (const match of cleaned.matchAll(pattern)) found.push(Number(match[1]));
  return found;
}
function hasNumber(output: unknown, n: number): boolean {
  const candidates = JSON.stringify(output).match(/\d+(?:\.\d+)?/g) ?? [];
  return candidates.some((value) => Number(value) === n || Math.round(Number(value)) === Math.round(n));
}
function quotedTitles(text: string): string[] {
  const normalizeTitle = (title: string) => title.trim().replace(/^[\s,.;:!?"'“”‘’]+|[\s,.;:!?"'“”‘’]+$/g, "");
  const matches = [...text.matchAll(/[""]([^""]+)[""]/g)].map((m) => normalizeTitle(m[1]));
  return matches.filter((title) => /\b(note|pack|qbank|q-bank|pyq|formula|viva)\b/i.test(title));
}
function containsValue(value: unknown, expected: string): boolean {
  if (typeof value === "string") return value.toLowerCase().includes(expected.toLowerCase());
  if (Array.isArray(value)) return value.some((item) => containsValue(item, expected));
  if (value && typeof value === "object") return Object.values(value).some((item) => containsValue(item, expected));
  return false;
}
function isRateLimit(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /rate.?limit|too many requests|\b429\b|resource_exhausted/i.test(text);
}
async function runCase(test: EvalCase): Promise<{ tools: ToolCall[]; calls: CallRecord[]; answer: string; trace?: TurnTrace; error?: string }> {
  const tools: ToolCall[] = [];
  const calls: CallRecord[] = [];
  let answer = "";
  let trace: TurnTrace | undefined;
  let error: string | undefined;
  try {
    for await (const event of streamBhaiTurn(
      { studentId: test.studentId, message: test.message, simulateFailure: false },
      { onToolResult: (name, _args, output) => { calls.push({ name, output }); } },
    )) {
      if (event.type === "tool-step" && event.status === "running") tools.push({ name: event.name });
      else if (event.type === "tool-step" && event.status === "done") {
        const tool = [...tools].reverse().find((item) => item.name === event.name && item.ok === undefined);
        if (tool) tool.ok = event.ok;
      } else if (event.type === "text") answer += event.text;
      else if (event.type === "trace") trace = event.trace;
      else if (event.type === "error") error = event.message;
    }
  } catch (caught) { error = caught instanceof Error ? caught.message : String(caught); }
  return { tools, calls, answer, trace, error };
}
async function main(): Promise<void> {
  const rows: Array<{ name: string; tools: string; status: string; reasons: string[] }> = [];
  try {
    for (let index = 0; index < cases.length; index++) {
      const test = cases[index];
      if (index > 0) await delay(4000);
      let result = await runCase(test);
      if (result.error && isRateLimit(result.error)) {
        await delay(20_000);
        result = await runCase(test);
        if (result.error && isRateLimit(result.error)) {
          rows.push({ name: test.name, tools: result.tools.map((tool) => tool.name).join(", ") || "—", status: "ERROR", reasons: [`Provider rate limit after retry: ${result.error}`] });
          continue;
        }
      }
      const reasons: string[] = [];
      if (result.error) reasons.push(`Turn error: ${result.error}`);
      const traceTools = result.trace?.toolsCalled ?? [];
      const called = new Set(traceTools.map((tool) => tool.name));
      for (const expected of test.expectedTools) {
        const successful = traceTools.some((tool) => tool.name === expected && tool.ok);
        if (!successful) reasons.push(`Expected successful tool ${expected}`);
      }
      for (const forbidden of test.forbiddenTools ?? []) if (called.has(forbidden)) reasons.push(`Forbidden tool called: ${forbidden}`);
      for (const value of extractNumbers(result.answer)) if (!result.calls.some((call) => hasNumber(call.output, value))) reasons.push(`Ungrounded value: ${value}`);
      const artifactOutput = result.calls.find((call) => call.name === "get_agent_artifacts")?.output;
      for (const title of quotedTitles(result.answer)) if (!artifactOutput || !containsValue(artifactOutput, title)) reasons.push(`Ungrounded note/pack title: “${title}”`);
      rows.push({ name: test.name, tools: traceTools.map((tool) => `${tool.name}${tool.ok ? "✓" : "✗"}`).join(", ") || "—", status: reasons.length ? "FAIL" : "PASS", reasons });
    }
  } finally {
    await writeDb(seed);
  }
  const widths = { name: Math.max(4, ...rows.map((row) => row.name.length)), tools: Math.max(5, ...rows.map((row) => row.tools.length)), status: 6 };
  const line = `+${"-".repeat(widths.name + 2)}+${"-".repeat(widths.tools + 2)}+${"-".repeat(widths.status + 2)}+`;
  console.log(line);
  console.log(`| ${"Case".padEnd(widths.name)} | ${"Tools called".padEnd(widths.tools)} | ${"Result".padEnd(widths.status)} |`);
  console.log(line);
  for (const row of rows) {
    console.log(`| ${row.name.padEnd(widths.name)} | ${row.tools.padEnd(widths.tools)} | ${row.status.padEnd(widths.status)} |`);
    for (const reason of row.reasons) console.log(`  - ${reason}`);
  }
  console.log(line);
  if (rows.some((row) => row.status === "FAIL" || row.status === "ERROR")) process.exitCode = 1;
}
void main();
