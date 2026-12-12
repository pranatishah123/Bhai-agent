import { Badge } from "@/components/ui/badge";
import type { SubjectWeakness } from "@/lib/client/types";

export function WeakSection({ subjects }: { subjects: SubjectWeakness[] }) {
  const rows = subjects
    .flatMap((s) => s.modules.map((m) => ({ subject: s.subject, ...m })))
    .sort((a, b) => a.averageScorePct - b.averageScorePct);

  const weak = rows.filter((r) => r.weak);
  const strong = rows.filter((r) => !r.weak).slice(0, 3);

  if (rows.length === 0) {
    return <p className="text-sm text-slate-400">No quiz or lab scores yet.</p>;
  }

  return (
    <div className="space-y-3">
      {weak.length === 0 && <p className="text-sm text-emerald-300">No weak modules right now.</p>}
      {weak.map((row) => (
        <div
          key={`${row.subject}-${row.module}`}
          className="flex items-center justify-between gap-2 rounded-lg bg-rose-500/10 px-3 py-2 ring-1 ring-inset ring-rose-400/20"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-100">{row.module}</p>
            <p className="truncate text-[11px] text-slate-400">{row.subject}</p>
          </div>
          <Badge tone="bad">{Math.round(row.averageScorePct)}%</Badge>
        </div>
      ))}
      {strong.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Stronger</p>
          {strong.map((row) => (
            <div
              key={`${row.subject}-${row.module}`}
              className="flex items-center justify-between gap-2 text-xs text-slate-300"
            >
              <span className="truncate">
                {row.module} <span className="text-slate-500">· {row.subject}</span>
              </span>
              <Badge tone="good">{Math.round(row.averageScorePct)}%</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}