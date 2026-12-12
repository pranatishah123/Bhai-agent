import { BookOpen, CalendarCheck, Library, TriangleAlert } from "lucide-react";
import { Section } from "@/components/ui/section";
import type { Snapshot } from "@/lib/client/types";
import { ArtifactsSection } from "./artifacts-section";
import { PlanSection } from "./plan-section";
import { ProgressSection } from "./progress-section";
import { WeakSection } from "./weak-section";

interface SnapshotPanelProps {
  snapshot: Snapshot | undefined;
  loading: boolean;
  error: string | undefined;
  onRetry: () => void;
}

function Skeleton() {
  return (
    <div className="space-y-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="glass h-32 animate-pulse" />
      ))}
    </div>
  );
}

export function SnapshotPanel({ snapshot, loading, error, onRetry }: SnapshotPanelProps) {
  return (
    <aside className="flex h-full min-h-0 flex-col">
      <h2 className="mb-3 px-1 text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300/80">
        Student Snapshot &amp; My Plan
      </h2>

      <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {loading && !snapshot && <Skeleton />}

        {error && (
          <div className="glass p-4 text-sm text-rose-200">
            <p className="mb-2">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="rounded-md bg-white/10 px-3 py-1 text-xs hover:bg-white/20"
            >
              Retry
            </button>
          </div>
        )}

        {snapshot && (
          <>
            <Section title="My Plan" icon={<CalendarCheck className="h-4 w-4 text-indigo-300" />}>
              <PlanSection plan={snapshot.plan} />
            </Section>
            <Section title="Progress" icon={<BookOpen className="h-4 w-4 text-indigo-300" />}>
              <ProgressSection subjects={snapshot.progress.subjects} />
            </Section>
            <Section title="Weak topics" icon={<TriangleAlert className="h-4 w-4 text-rose-300" />}>
              <WeakSection subjects={snapshot.weakTopics.subjects} />
            </Section>
            <Section title="Saved agent work" icon={<Library className="h-4 w-4 text-indigo-300" />}>
              <ArtifactsSection subjects={snapshot.artifacts.subjects} />
            </Section>
          </>
        )}
      </div>
    </aside>
  );
}