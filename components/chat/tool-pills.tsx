import { Check, Loader2, X } from "lucide-react";
import type { ToolStepView } from "@/lib/client/use-bhai-chat";

const LABELS: Record<string, string> = {
  get_student_progress: "Checking material progress & remaining pages",
  get_weak_topics: "Checking quiz & lab scores",
  get_agent_artifacts: "Looking up your Pluto notes & Kabir packs",
  get_study_plan: "Checking your study plan",
  mutate_study_plan_or_recommend_action: "Preparing action cards",
  ask_uzi: "Consulting Uzi on university rules",
  ask_kabir: "Delegating to Kabir",
  ask_lilic: "Delegating to Lilic",
};

const SPECIALISTS = new Set(["ask_uzi", "ask_kabir", "ask_lilic"]);

function subjectOf(args: Record<string, unknown>): string | null {
  const subject = args.subject;
  return typeof subject === "string" && subject ? subject : null;
}

function pillClass(step: ToolStepView): string {
  if (step.status === "running") return "bg-indigo-500/15 text-indigo-100 ring-indigo-400/40";
  if (step.ok === false) return "bg-rose-500/15 text-rose-100 ring-rose-400/40";
  if (SPECIALISTS.has(step.name)) return "bg-violet-500/20 text-violet-100 ring-violet-400/40";
  return "bg-emerald-500/10 text-emerald-100 ring-emerald-400/30";
}

export function ToolPills({ steps }: { steps: ToolStepView[] }) {
  if (steps.length === 0) return null;

  return (
    <div className="mb-3 rounded-xl bg-black/20 p-3 ring-1 ring-inset ring-white/5">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
        Tool steps
      </p>
      <div className="flex flex-wrap gap-2">
        {steps.map((step) => {
          const subject = subjectOf(step.args);
          return (
            <span
              key={step.key}
              className={`fade-in-up inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ring-1 ring-inset ${pillClass(step)}`}
            >
              {step.status === "running" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : step.ok === false ? (
                <X className="h-3 w-3" />
              ) : (
                <Check className="h-3 w-3" />
              )}
              {LABELS[step.name] ?? step.name}
              {subject ? ` · ${subject}` : ""}
              {step.latencyMs !== undefined && (
                <span className="text-[10px] opacity-60">{Math.round(step.latencyMs)}ms</span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}