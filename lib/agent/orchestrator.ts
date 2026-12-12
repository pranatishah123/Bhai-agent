import { streamText, stepCountIs, tool } from "ai";
import { z } from "zod";
import { tools as dataTools } from "@/lib/tools";
import { ActionCardSchema } from "@/lib/tools/actions";
import { specialistTools } from "./specialists";
import { getModel } from "./models";
import { buildBhaiSystemPrompt } from "./prompts";
import { simulatePrimaryFailureIfRequested } from "./fallback";

export type ToolTrace = { name: string; args: unknown; latencyMs: number; ok: boolean; error?: string };
export type TurnTrace = { toolsCalled: ToolTrace[]; totalLatencyMs: number; tokenUsage: { inputTokens: number | null; outputTokens: number | null; totalTokens: number | null } | null; estimatedCostUsd: number | null; modelUsed: string; fallbackTriggered: boolean; cacheHit: boolean };
export type TurnEvent = { type: "tool-step"; name: string; status: "running" | "done"; args?: unknown; latencyMs?: number; ok?: boolean } | { type: "text"; text: string } | { type: "action-cards"; cards: z.infer<typeof ActionCardSchema>[] } | { type: "trace"; trace: TurnTrace } | { type: "error"; message: string };
export type TurnRequest = { studentId: string; message: string; history?: Array<{ role: "user" | "assistant"; content: string }>; simulateFailure?: boolean };
export type TurnOptions = { onToolResult?: (name: string, args: unknown, output: unknown) => void | Promise<void> };

type ToolResultEnvelope = { ok: boolean; data?: unknown; error?: { message: string; issues?: Array<{ path: string; message: string }> } };
function toToolResult(value: unknown): ToolResultEnvelope {
  const parsed = z.object({ ok: z.boolean(), data: z.unknown().optional(), error: z.object({ message: z.string(), issues: z.array(z.object({ path: z.string(), message: z.string() })).optional() }).optional() }).safeParse(value);
  return parsed.success ? parsed.data : { ok: false };
}
function safeToolError(value: unknown): string {
  const message = value instanceof Error ? value.message : typeof value === "string" ? value : "Tool failed.";
  return message
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(?:sk-[\w-]{8,}|gsk_[\w-]{8,}|AIza[\w-]{20,})\b/g, "[redacted]")
    .replace(/(api[_-]?key|authorization|access[_-]?token|secret)\s*[:=]\s*["']?[^\s,"'&}]+/gi, "$1=[redacted]")
    .slice(0, 8000);
}
function cardsFromToolResult(value: unknown): z.infer<typeof ActionCardSchema>[] {
  const envelope = toToolResult(value);
  if (!envelope.ok || typeof envelope.data !== "object" || envelope.data === null || !("kind" in envelope.data)) return [];
  if (envelope.data.kind === "CARD" && "card" in envelope.data) {
    const card = ActionCardSchema.safeParse(envelope.data.card);
    return card.success ? [card.data] : [];
  }
  if (envelope.data.kind === "CARDS" && "cards" in envelope.data && Array.isArray(envelope.data.cards)) {
    const parsed = z.array(ActionCardSchema).max(3).safeParse(envelope.data.cards);
    return parsed.success ? parsed.data : [];
  }
  return [];
}
function priceFor(slot: "primary" | "fallback", inputTokens: number | undefined, outputTokens: number | undefined): number | null {
  const prefix = slot === "primary" ? "PRIMARY" : "FALLBACK";
  const inputRaw = process.env[`${prefix}_PRICE_IN_PER_M`];
  const outputRaw = process.env[`${prefix}_PRICE_OUT_PER_M`];
  if (!inputRaw || !outputRaw || inputTokens === undefined || outputTokens === undefined) return null;
  const inputPrice = Number(inputRaw);
  const outputPrice = Number(outputRaw);
  if (!Number.isFinite(inputPrice) || !Number.isFinite(outputPrice)) return null;
  return (inputTokens * inputPrice + outputTokens * outputPrice) / 1_000_000;
}

export async function* streamBhaiTurn(request: TurnRequest, options: TurnOptions = {}): AsyncGenerator<TurnEvent> {
  const started = performance.now();
  const trace: TurnTrace = { toolsCalled: [], totalLatencyMs: 0, tokenUsage: null, estimatedCostUsd: null, modelUsed: "", fallbackTriggered: false, cacheHit: false };
  const cards: z.infer<typeof ActionCardSchema>[] = [];
  const slots = ["primary", "fallback"] as const;
  let completed = false;
  let lastError: unknown;
  for (const slot of slots) {
    if (slot === "fallback") trace.fallbackTriggered = true;
    const selected = getModel(slot);
    trace.modelUsed = selected.id;
    const textSteps: Array<{ text: string; hadToolCall: boolean }> = [];
    let currentStepText: string[] = [];
    let currentStepHadToolCall = false;
    const callStartedAt = new Map<string, number>();
    const callTrace = new Map<string, ToolTrace>();
    const history = request.history?.map((turn) => `${turn.role}: ${turn.content}`).join("\n") ?? "";
    const prompt = history ? `Conversation so far:\n${history}\n\nUser: ${request.message}` : request.message;
    try {
      if (slot === "primary") simulatePrimaryFailureIfRequested(request.simulateFailure === true || process.env.SIMULATE_PRIMARY_FAILURE === "true" || process.env.SIMULATE_FAILURE === "1");
      const result = streamText({ model: selected.model, system: buildBhaiSystemPrompt(request.studentId), prompt, tools: buildAiTools(cards, options.onToolResult), stopWhen: stepCountIs(10), maxRetries: 0, timeout: 45_000, onError: () => {} });
      for await (const part of result.stream) {
        if (part.type === "tool-call") {
          currentStepHadToolCall = true;
          const args = "input" in part ? part.input : undefined;
          const item: ToolTrace = { name: part.toolName, args, latencyMs: 0, ok: false };
          trace.toolsCalled.push(item);
          callStartedAt.set(part.toolCallId, performance.now());
          callTrace.set(part.toolCallId, item);
          yield { type: "tool-step", name: item.name, status: "running", args };
        } else if (part.type === "tool-result" || part.type === "tool-error") {
          const item = callTrace.get(part.toolCallId);
          if (item) {
            item.latencyMs = performance.now() - (callStartedAt.get(part.toolCallId) ?? started);
            const resultEnvelope = part.type === "tool-result" ? toToolResult(part.output) : null;
            item.ok = resultEnvelope?.ok ?? false;
            if (!item.ok) {
              const resultError = resultEnvelope?.error;
              const details = resultError?.issues?.map((issue) => `${issue.path || "<root>"}: ${issue.message}`).join("; ");
              item.error = safeToolError(part.type === "tool-error" ? part.error : resultError ? `${resultError.message}${details ? `: ${details}` : ""}` : "Tool reported ok=false.");
            }
            yield { type: "tool-step", name: item.name, status: "done", args: item.args, latencyMs: item.latencyMs, ok: item.ok };
          }
        } else if (part.type === "text-delta") currentStepText.push(part.text);
        else if (part.type === "finish-step") {
          textSteps.push({ text: currentStepText.join(""), hadToolCall: currentStepHadToolCall });
          currentStepText = [];
          currentStepHadToolCall = false;
        } else if (part.type === "error") throw part.error;
      }
      if (currentStepText.length || currentStepHadToolCall) textSteps.push({ text: currentStepText.join(""), hadToolCall: currentStepHadToolCall });
      const usage = await result.usage;
      if (usage.inputTokens !== undefined || usage.outputTokens !== undefined || usage.totalTokens !== undefined) trace.tokenUsage = { inputTokens: usage.inputTokens ?? null, outputTokens: usage.outputTokens ?? null, totalTokens: usage.totalTokens ?? null };
      trace.estimatedCostUsd = priceFor(slot, usage.inputTokens, usage.outputTokens);
      const lastStep = textSteps.at(-1);
      const finalSteps = lastStep?.text && !lastStep.hadToolCall
        ? [lastStep.text]
        : textSteps.map((step) => step.text).filter((text) => text.length > 0);
      for (const [index, text] of finalSteps.entries()) {
        if (index > 0) yield { type: "text", text: "\n\n" };
        yield { type: "text", text };
      }
      completed = true;
      break;
    } catch (error) {
      lastError = error;
      if (textSteps.some((step) => step.text.length > 0) || currentStepText.length || slot === "fallback") break;
      trace.toolsCalled.length = 0;
      cards.length = 0;
    }
  }
  if (!completed) {
    trace.totalLatencyMs = performance.now() - started;
    yield { type: "error", message: lastError instanceof Error ? lastError.message : "Bhai could not complete the turn." };
    yield { type: "action-cards", cards };
    yield { type: "trace", trace };
    return;
  }
  yield { type: "action-cards", cards };
  trace.totalLatencyMs = performance.now() - started;
  yield { type: "trace", trace };
}

function buildAiTools(cards: z.infer<typeof ActionCardSchema>[], onToolResult?: TurnOptions["onToolResult"]) {
  const wrap = <T extends { description: string; inputSchema: z.ZodType; run: (input: never) => Promise<unknown> }>(name: string, definition: T) => tool({
    description: definition.description,
    inputSchema: definition.inputSchema,
    execute: async (input) => {
      const output = await definition.run(input as never);
      await onToolResult?.(name, input, output);
      for (const card of cardsFromToolResult(output)) {
        if (cards.length >= 3) break;
        cards.push(card);
      }
      return output;
    },
  });
  return {
    get_student_progress: wrap("get_student_progress", dataTools.get_student_progress),
    get_weak_topics: wrap("get_weak_topics", dataTools.get_weak_topics),
    get_agent_artifacts: wrap("get_agent_artifacts", dataTools.get_agent_artifacts),
    get_study_plan: wrap("get_study_plan", dataTools.get_study_plan),
    mutate_study_plan_or_recommend_action: wrap("mutate_study_plan_or_recommend_action", dataTools.mutate_study_plan_or_recommend_action),
    ...Object.fromEntries(Object.entries(specialistTools).map(([name, definition]) => [name, {
      ...definition,
      execute: async (input: unknown, executeOptions: Parameters<typeof definition.execute>[1]) => {
        const output = await definition.execute(input as never, executeOptions);
        await onToolResult?.(name, input, output);
        return output;
      },
    }])),
  };
}
