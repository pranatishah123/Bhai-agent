import { z } from "zod";

export type ToolError = { message: string; issues?: Array<{ path: string; message: string }> };
export type ToolResult<T> =
  | { ok: true; data: T; meta: { toolName: string; args: unknown; latencyMs: number } }
  | { ok: false; error: ToolError; meta?: { toolName: string; args?: unknown; latencyMs?: number } };

type ToolDefinition<I extends z.ZodType, O extends z.ZodType> = {
  name: string;
  description: string;
  inputSchema: I;
  outputSchema: O;
  execute: (input: z.infer<I>) => Promise<z.input<O>> | z.input<O>;
};

export function defineTool<I extends z.ZodType, O extends z.ZodType>(definition: ToolDefinition<I, O>) {
  return {
    ...definition,
    async run(rawInput: unknown): Promise<ToolResult<z.infer<O>>> {
      const start = performance.now();
      const input = definition.inputSchema.safeParse(rawInput);
      if (!input.success) {
        return { ok: false, error: { message: "Invalid tool input", issues: input.error.issues.map((issue) => ({ path: issue.path.map(String).join("."), message: issue.message })) }, meta: { toolName: definition.name, args: rawInput, latencyMs: performance.now() - start } };
      }
      try {
        const result = await definition.execute(input.data);
        const output = definition.outputSchema.safeParse(result);
        const latencyMs = performance.now() - start;
        if (!output.success) {
          return { ok: false, error: { message: "Tool output failed validation", issues: output.error.issues.map((issue) => ({ path: issue.path.map(String).join("."), message: issue.message })) }, meta: { toolName: definition.name, args: input.data, latencyMs } };
        }
        return { ok: true, data: output.data, meta: { toolName: definition.name, args: input.data, latencyMs } };
      } catch (error) {
        return { ok: false, error: { message: error instanceof Error ? error.message : "Tool execution failed" }, meta: { toolName: definition.name, args: input.data, latencyMs: performance.now() - start } };
      }
    },
  };
}
