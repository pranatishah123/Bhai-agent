"use client";

import { Activity, Bot } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Badge } from "@/components/ui/badge";
import type { Trace } from "@/lib/client/types";
import type { ChatMessage } from "@/lib/client/use-bhai-chat";
import { ActionCards } from "./action-cards";
import { ToolPills } from "./tool-pills";

interface MessageBubbleProps {
  message: ChatMessage;
  studentId: string;
  onCardApplied: () => void;
  onOpenTrace: (trace: Trace) => void;
}

export function MessageBubble({ message, studentId, onCardApplied, onOpenTrace }: MessageBubbleProps) {
  if (message.role === "user") {
    return (
      <div className="fade-in-up flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-indigo-500/30 px-4 py-2.5 text-sm text-white ring-1 ring-inset ring-indigo-400/30">
          {message.content}
        </p>
      </div>
    );
  }

  const streaming = message.status === "streaming";
  const waiting = streaming && message.content === "";
  const toolsRunning = message.steps.some((s) => s.status === "running");

  return (
    <div className="fade-in-up flex gap-3">
      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 ring-1 ring-inset ring-indigo-400/40">
        <Bot className="h-4 w-4 text-indigo-200" />
      </div>

      <div className="min-w-0 flex-1">
        <ToolPills steps={message.steps} />

        {waiting && (
          <p className="animate-pulse text-sm text-slate-400">
            {message.steps.length === 0 || toolsRunning ? "Bhai is checking your data…" : "Writing the answer…"}
          </p>
        )}

        {message.content && (
          <div className="prose-bhai">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
          </div>
        )}

        {message.status === "error" && (
          <p className="mt-2 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-200 ring-1 ring-inset ring-rose-400/30">
            {message.error}
          </p>
        )}

        <ActionCards cards={message.cards} studentId={studentId} onApplied={onCardApplied} />

        {message.trace && (
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => message.trace && onOpenTrace(message.trace)}
              className="inline-flex items-center gap-1.5 rounded-md bg-white/5 px-2.5 py-1 text-xs text-slate-300 ring-1 ring-inset ring-white/10 hover:bg-white/10"
            >
              <Activity className="h-3 w-3" />
              Trace
            </button>
            {message.trace.cacheHit && <Badge tone="good">cached</Badge>}
            {message.trace.fallbackTriggered && <Badge tone="warn">fallback used</Badge>}
          </div>
        )}
      </div>
    </div>
  );
}
