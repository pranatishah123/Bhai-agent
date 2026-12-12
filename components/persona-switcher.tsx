"use client";

import { RotateCcw } from "lucide-react";
import type { StudentSummary } from "@/lib/client/types";

interface PersonaSwitcherProps {
  students: StudentSummary[];
  activeId: string;
  resetting: boolean;
  onChange: (id: string) => void;
  onReset: () => void;
}

export function PersonaSwitcher({ students, activeId, resetting, onChange, onReset }: PersonaSwitcherProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {students.map((student) => {
        const active = student.id === activeId;
        return (
          <button
            key={student.id}
            type="button"
            onClick={() => onChange(student.id)}
            className={`rounded-xl px-3 py-1.5 text-left text-xs ring-1 ring-inset transition ${
              active
                ? "bg-indigo-500/30 text-white ring-indigo-400/60"
                : "bg-white/5 text-slate-300 ring-white/10 hover:bg-white/10"
            }`}
          >
            <span className="block font-medium">{student.name}</span>
            <span className="block text-[10px] opacity-70">Sem {student.semester}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onReset}
        disabled={resetting}
        title="Reset demo data"
        className="flex items-center gap-1 rounded-xl bg-white/5 px-3 py-2 text-xs text-slate-300 ring-1 ring-inset ring-white/10 hover:bg-white/10 disabled:opacity-50"
      >
        <RotateCcw className={`h-3 w-3 ${resetting ? "animate-spin" : ""}`} />
        Reset demo
      </button>
    </div>
  );
}