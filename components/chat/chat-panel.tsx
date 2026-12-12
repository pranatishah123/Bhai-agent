"use client";

import { Send, Square } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { StudentSummary, Trace } from "@/lib/client/types";
import { useBhaiChat } from "@/lib/client/use-bhai-chat";
import { MessageBubble } from "./message-bubble";
import { StarterPrompts } from "./starter-prompts";
import { TraceDrawer } from "./trace-drawer";

interface ChatPanelProps {
  student: StudentSummary;
  onDataChanged: () => void;
}

export function ChatPanel({ student, onDataChanged }: ChatPanelProps) {
  const { messages, busy, send, stop, simulateFailure, setSimulateFailure } = useBhaiChat({
    studentId: student.id,
    onTurnDone: onDataChanged,
  });
  const [input, setInput] = useState("");
  const [trace, setTrace] = useState<Trace | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [messages]);

  function submit() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    void send(text);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <section className="glass flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-white/5 px-5 py-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Chat with Bhai</h2>
          <p className="text-[11px] text-slate-400">
            {student.name} · Sem {student.semester} · {student.university}
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-400">
          <input
            type="checkbox"
            checked={simulateFailure}
            onChange={(e) => setSimulateFailure(e.target.checked)}
            className="accent-indigo-400"
          />
          Simulate primary model failure
        </label>
      </header>

      <div className="scroll-thin min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-2xl pt-4">
            <h3 className="mb-1 text-2xl font-semibold text-white">Hi {student.name}, I&apos;m Bhai.</h3>
            <p className="mb-6 text-sm text-slate-400">
              I check your real progress, scores, saved notes and plan, and hand off to Uzi, Kabir
              or Lilic when needed. Try one:
            </p>
            <StarterPrompts
              subjects={student.subjects.map((s) => s.name)}
              disabled={busy}
              onPick={(text) => void send(text)}
            />
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              studentId={student.id}
              onCardApplied={onDataChanged}
              onOpenTrace={setTrace}
            />
          ))
        )}
        <div ref={endRef} />
      </div>

      <footer className="border-t border-white/5 p-4">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Ask Bhai about your studies…"
            className="scroll-thin max-h-32 min-h-[44px] flex-1 resize-none rounded-xl bg-black/30 px-4 py-3 text-sm text-white outline-none ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:ring-indigo-400/60"
          />
          {busy ? (
            <button
              type="button"
              onClick={stop}
              aria-label="Stop"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/30 text-white ring-1 ring-inset ring-rose-400/40 hover:bg-rose-500/45"
            >
              <Square className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!input.trim()}
              aria-label="Send"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/40 text-white ring-1 ring-inset ring-indigo-400/50 hover:bg-indigo-500/60 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
      </footer>

      <TraceDrawer trace={trace} onClose={() => setTrace(null)} />
    </section>
  );
}
