import type { LanguageModel } from "ai";
import { getModel } from "./models";

const TIMEOUT_MS = 15_000;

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
    // Set SIMULATE_PRIMARY_FAILURE=true in .env.local to demo the fallback in your Loom
    if (process.env.SIMULATE_PRIMARY_FAILURE === "true") {
      throw new Error("Simulated primary failure");
    }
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