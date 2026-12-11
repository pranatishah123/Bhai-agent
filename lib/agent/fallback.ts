import type { LanguageModel } from "ai";
import { getModel } from "./models";

const TIMEOUT_MS = 45_000;

export function simulatePrimaryFailureIfRequested(simulateFailure: boolean): void {
  if (simulateFailure) throw new Error("Simulated primary failure");
}

export type FallbackMeta = {
  modelUsed: string;
  fallbackTriggered: boolean;
  primaryError?: string;
};

export async function withFallback<T>(
  run: (model: LanguageModel, signal: AbortSignal) => Promise<T>
): Promise<{ result: T; meta: FallbackMeta }> {
  const primary = getModel("primary");
  try {
    simulatePrimaryFailureIfRequested(process.env.SIMULATE_PRIMARY_FAILURE === "true" || process.env.SIMULATE_FAILURE === "1");
    const result = await run(primary.model, AbortSignal.timeout(TIMEOUT_MS));
    return { result, meta: { modelUsed: primary.id, fallbackTriggered: false } };
  } catch (err) {
    const primaryError = err instanceof Error ? err.message : String(err);
    const fallback = getModel("fallback");
    const result = await run(fallback.model, AbortSignal.timeout(TIMEOUT_MS));
    return {
      result,
      meta: { modelUsed: fallback.id, fallbackTriggered: true, primaryError },
    };
  }
}
