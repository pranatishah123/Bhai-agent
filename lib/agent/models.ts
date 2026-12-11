import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";
import { z } from "zod";

const env = z.object({
  PRIMARY_MODEL: z.string().trim().min(1),
  FALLBACK_MODEL: z.string().trim().min(1),
  OPENROUTER_API_KEY: z.string().trim().min(1),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().trim().min(1),
}).parse(process.env);

const openrouter = createOpenRouter({ apiKey: env.OPENROUTER_API_KEY });
const google = createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });

export type ModelSlot = "primary" | "fallback";
export function getModel(slot: ModelSlot): { model: LanguageModel; id: string } {
  if (slot === "primary") return { model: openrouter(env.PRIMARY_MODEL), id: `openrouter:${env.PRIMARY_MODEL}` };
  return { model: google(env.FALLBACK_MODEL), id: `google:${env.FALLBACK_MODEL}` };
}