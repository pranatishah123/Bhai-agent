import { Badge } from "@/components/ui/badge";
import { formatWhen } from "@/lib/client/format";
import type { PlanTask, StudyPlan } from "@/lib/client/types";

function byDue(a: PlanTask, b: PlanTask): number {
  return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
}

function TaskRow({ task, overdue }: { task: PlanTask; overdue?: boolean }) {
  const done = task.status.toUpperCase() === "DONE";
  return (
    <li className="fade-in-up flex items-start gap-2 rounded-lg bg-white/5 px-3 py-2 ring-1 ring-inset ring-white/10">
      <span
        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
          done ? "bg-emerald-400" : overdue ? "bg-rose-400" : "bg-indigo-400"
        }`}
      />
      <div className="min-w-0 flex-1">
        <p className={`text-sm text-slate-100 ${done ? "line-through opacity-60" : ""}`}>
          {task.title}
        </p>
        <p className={`text-[11px] ${overdue ? "text-rose-300" : "text-slate-400"}`}>
          {overdue ? "Overdue · " : ""}
          {formatWhen(task.dueDate)} · {task.subject}
        </p>
      </div>
      {task.source === "BHAI" && <Badge tone="accent">Bhai</Badge>}
    </li>
  );
}

export function PlanSection({ plan }: { plan: StudyPlan }) {
  const overdue = [...plan.overdueTasks].sort(byDue);
  const upcoming = [...plan.upcomingTasks].sort(byDue);

  return (
    <div className="space-y-3">
      {plan.exams.length > 0 && (
        <div className="space-y-1.5">
          {plan.exams.map((exam) => (
            <div key={exam.subject} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-slate-300">{exam.subject} exam</span>
              <Badge tone={exam.daysUntilExam <= 3 ? "bad" : exam.daysUntilExam <= 7 ? "warn" : "neutral"}>
                {exam.daysUntilExam === 0 ? "today" : `in ${exam.daysUntilExam}d`}
              </Badge>
            </div>
          ))}
        </div>
      )}

      {overdue.length > 0 && (
        <ul className="space-y-1.5">
          {overdue.map((task) => (
            <TaskRow key={task.id} task={task} overdue />
          ))}
        </ul>
      )}

      {upcoming.length > 0 && (
        <ul className="space-y-1.5">
          {upcoming.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </ul>
      )}

      {overdue.length === 0 && upcoming.length === 0 && (
        <p className="text-sm text-slate-400">No tasks yet. Ask Bhai for a plan.</p>
      )}
    </div>
  );
}