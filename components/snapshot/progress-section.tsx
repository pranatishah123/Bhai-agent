import type { MaterialProgress, SubjectProgress } from "@/lib/client/types";

const LABELS: Record<MaterialProgress["kind"], string> = {
  BH_NOTES: "BH Notes",
  PYQ: "PYQs",
  VIVA_IMP: "VIVA IMPs",
  QBANK: "QBanks",
};

function barColor(percent: number): string {
  if (percent >= 70) return "bg-emerald-400";
  if (percent >= 40) return "bg-indigo-400";
  return "bg-rose-400";
}

export function ProgressSection({ subjects }: { subjects: SubjectProgress[] }) {
  if (subjects.length === 0) {
    return <p className="text-sm text-slate-400">No progress data yet.</p>;
  }

  return (
    <div className="space-y-5">
      {subjects.map((subject) => (
        <div key={subject.subject}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-100">{subject.subject}</p>
            {subject.reading && (
              <p className="text-[11px] text-slate-400">
                {subject.reading.hoursRead}/{subject.reading.hoursTarget} h ·{" "}
                {subject.reading.streakDays}-day streak
              </p>
            )}
          </div>
          <div className="space-y-2">
            {subject.materials.map((material) => {
              const percent = Math.round(material.percentCompleted);
              const left =
                material.remainingUnits > 0
                  ? `${material.remainingUnits} ${material.unitLabel} left`
                  : "all done";
              return (
                <div key={material.kind}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-slate-300">{LABELS[material.kind]}</span>
                    <span className="text-slate-400">
                      {percent}% · {left}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor(percent)}`}
                      style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}