"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import type { Trace } from "@/lib/client/types";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/5 px-3 py-2 ring-1 ring-inset ring-white/10">
      <p className="text-[10px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className="break-words text-sm text-slate-100">{value}</p>
    </div>
  );
}

function tokensText(trace: Trace): string {
  const usage = trace.tokenUsage;
  if (!usage) return "not reported";
  const fmt = (n: number | null) => (n === null ? "?" : String(n));
  return `${fmt(usage.inputTokens)} in · ${fmt(usage.outputTokens)} out · ${fmt(usage.totalTokens)} total`;
}

function costText(trace: Trace): string {
  if (trace.estimatedCostUsd === null) return "not configured (no price set)";
  return `$${trace.estimatedCostUsd.toFixed(6)}`;
}

export function TraceDrawer({ trace, onClose }: { trace: Trace | null; onClose: () => void }) {
  useEffect(() => {
    if (!trace) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trace, onClose]);

  if (!trace) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={onClose}>
      <aside
        className="glass scroll-thin h-full w-full max-w-md overflow-y-auto rounded-none p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-300">
            Agent trace
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trace"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="mb-4 grid grid-cols-2 gap-2">
          <Stat label="Total latency" value={`${Math.round(trace.totalLatencyMs)} ms`} />
          <Stat label="Model used" value={trace.modelUsed} />
          <Stat label="Tokens" value={tokensText(trace)} />
          <Stat label="Estimated cost" value={costText(trace)} />
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          <Badge tone={trace.fallbackTriggered ? "warn" : "neutral"}>
            fallbackTriggered: {String(trace.fallbackTriggered)}
          </Badge>
          <Badge tone={trace.cacheHit ? "good" : "neutral"}>cacheHit: {String(trace.cacheHit)}</Badge>
        </div>

        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Tools called ({trace.toolsCalled.length})
        </h3>
        {trace.toolsCalled.length === 0 && (
          <p className="text-sm text-slate-400">No tools were called in this turn.</p>
        )}
        <ul className="space-y-2">
          {trace.toolsCalled.map((tool, index) => (
            <li
              key={`${tool.name}-${index}`}
              className="rounded-lg bg-white/5 p-3 ring-1 ring-inset ring-white/10"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-slate-100">{tool.name}</span>
                <span className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">{Math.round(tool.latencyMs)} ms</span>
                  <Badge tone={tool.ok ? "good" : "bad"}>{tool.ok ? "ok" : "failed"}</Badge>
                </span>
              </div>
              <pre className="scroll-thin overflow-x-auto text-[11px] text-slate-400">
                {JSON.stringify(tool.args, null, 2)}
              </pre>
              {tool.error && <p className="mt-1 text-xs text-rose-300">{tool.error}</p>}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}