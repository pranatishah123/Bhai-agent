"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { streamBhai } from "./api";
import type { ActionCard, StreamEvent, Trace } from "./types";

export interface ToolStepView {
  key: string;
  name: string;
  args: Record<string, unknown>;
  status: "running" | "done";
  ok?: boolean;
  latencyMs?: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps: ToolStepView[];
  cards: ActionCard[];
  trace: Trace | null;
  status: "streaming" | "done" | "error";
  error?: string;
}

interface Options {
  studentId: string;
  /** Called after each finished turn so the side panel can refresh. */
  onTurnDone?: () => void;
}

function newId(): string {
  return crypto.randomUUID();
}

function findRunningStep(
  steps: ToolStepView[],
  name: string,
  args: Record<string, unknown>,
): number {
  const argKey = JSON.stringify(args);
  const exact = steps.findIndex(
    (s) => s.status === "running" && s.name === name && JSON.stringify(s.args) === argKey,
  );
  if (exact >= 0) return exact;
  return steps.findIndex((s) => s.status === "running" && s.name === name);
}

function applyEvent(msg: ChatMessage, event: StreamEvent): ChatMessage {
  switch (event.type) {
    case "tool-step": {
      if (event.status === "running") {
        return {
          ...msg,
          steps: [
            ...msg.steps,
            { key: newId(), name: event.name, args: event.args, status: "running" },
          ],
        };
      }
      const index = findRunningStep(msg.steps, event.name, event.args);
      if (index < 0) return msg;
      const steps = msg.steps.map((s, i) =>
        i === index
          ? { ...s, status: "done" as const, ok: event.ok, latencyMs: event.latencyMs }
          : s,
      );
      return { ...msg, steps };
    }
    case "text":
      return { ...msg, content: msg.content + event.text };
    case "action-cards":
      return { ...msg, cards: event.cards };
    case "trace":
      return { ...msg, trace: event.trace };
    case "error":
      return {
        ...msg,
        status: "error",
        error: event.message ?? event.error ?? "Bhai could not complete the turn.",
      };
  }
}

export function useBhaiChat({ studentId, onTurnDone }: Options) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);

      const history = messages
        .filter((m) => m.content.trim() && m.status !== "error")
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const assistantId = newId();
      const userMessage: ChatMessage = {
        id: newId(),
        role: "user",
        content: trimmed,
        steps: [],
        cards: [],
        trace: null,
        status: "done",
      };
      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        steps: [],
        cards: [],
        trace: null,
        status: "streaming",
      };
      setMessages((prev) => [...prev, userMessage, assistantMessage]);

      const update = (fn: (m: ChatMessage) => ChatMessage) =>
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? fn(m) : m)));

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamBhai(
          { studentId, message: trimmed, history, simulateFailure },
          (event) => update((m) => applyEvent(m, event)),
          controller.signal,
        );
        update((m) => (m.status === "streaming" ? { ...m, status: "done" } : m));
      } catch (err: unknown) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          update((m) => ({
            ...m,
            status: "error",
            error: err instanceof Error ? err.message : "Something went wrong.",
          }));
        }
      } finally {
        busyRef.current = false;
        setBusy(false);
        onTurnDone?.();
      }
    },
    [messages, studentId, simulateFailure, onTurnDone],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { messages, busy, send, stop, simulateFailure, setSimulateFailure };
}