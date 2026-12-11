import { groq } from "@ai-sdk/groq";
import { google } from "@ai-sdk/google";
import type { LanguageModel } from "ai";
import { z } from "zod";

const env = z
  .object({
    PRIMARY_MODEL: z.string().min(1),
    FALLBACK_MODEL: z.string().min(1),
  })
  .parse(process.env);

export type ModelSlot = "primary" | "fallback";

export function getModel(slot: ModelSlot): { model: LanguageModel; id: string } {
  if (slot === "primary") {
    return { model: groq(env.PRIMARY_MODEL), id: `groq:${env.PRIMARY_MODEL}` };
  }
  return { model: google(env.FALLBACK_MODEL), id: `google:${env.FALLBACK_MODEL}` };
}