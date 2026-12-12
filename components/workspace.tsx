"use client";

import { BrainCircuit } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchStudents, resetData } from "@/lib/client/api";
import type { StudentSummary } from "@/lib/client/types";
import { useSnapshot } from "@/lib/client/use-snapshot";
import { ChatPanel } from "./chat/chat-panel";
import { PersonaSwitcher } from "./persona-switcher";
import { SnapshotPanel } from "./snapshot/snapshot-panel";

const DEFAULT_STUDENT_ID = "rohan";

export function Workspace() {
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [activeId, setActiveId] = useState(DEFAULT_STUDENT_ID);
  const [resetCount, setResetCount] = useState(0);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchStudents()
      .then((list) => {
        if (!cancelled) setStudents(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load students.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const student = students.find((s) => s.id === activeId) ?? students[0];
  const { snapshot, loading, error: snapshotError, refresh } = useSnapshot(student?.id ?? activeId);

  async function handleReset() {
    setResetting(true);
    setError(null);
    try {
      const list = await resetData();
      setStudents(list);
      setResetCount((c) => c + 1);
      refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not reset demo data.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col gap-3 p-3 lg:h-screen lg:p-4">
      <header className="glass flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/25 ring-1 ring-inset ring-indigo-400/50">
            <BrainCircuit className="h-5 w-5 text-indigo-200" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-white">BrainHeaters · Bhai</h1>
            <p className="text-[11px] text-slate-400">Agentic Study Orchestrator</p>
          </div>
        </div>
        <PersonaSwitcher
          students={students}
          activeId={student?.id ?? activeId}
          resetting={resetting}
          onChange={setActiveId}
          onReset={() => void handleReset()}
        />
      </header>

      {error && <p className="px-1 text-xs text-rose-300">{error}</p>}

      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="h-[78vh] lg:h-auto lg:min-h-0">
          {student ? (
            <ChatPanel
              key={`${student.id}-${resetCount}`}
              student={student}
              onDataChanged={refresh}
            />
          ) : (
            <div className="glass h-full animate-pulse" />
          )}
        </div>
        <div className="lg:min-h-0">
          <SnapshotPanel
            snapshot={snapshot}
            loading={loading}
            error={snapshotError}
            onRetry={refresh}
          />
        </div>
      </div>
    </main>
  );
}