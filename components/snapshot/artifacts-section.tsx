import { Badge, type Tone } from "@/components/ui/badge";
import { formatDay } from "@/lib/client/format";
import type { Artifact, SubjectArtifacts } from "@/lib/client/types";

const AGENT: Record<Artifact["agent"], { label: string; tone: Tone }> = {
  PLUTO: { label: "Pluto note", tone: "accent" },
  KABIR: { label: "Kabir pack", tone: "warn" },
  LILIC: { label: "Lilic doubt", tone: "good" },
};

export function ArtifactsSection({ subjects }: { subjects: SubjectArtifacts[] }) {
  const items = subjects.flatMap((s) => s.artifacts.map((a) => ({ subject: s.subject, ...a })));

  if (items.length === 0) {
    return <p className="text-sm text-slate-400">Nothing saved from Pluto, Kabir or Lilic yet.</p>;
  }

  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id} className="rounded-lg bg-white/5 px-3 py-2 ring-1 ring-inset ring-white/10">
          <div className="mb-1 flex items-center justify-between gap-2">
            <Badge tone={AGENT[item.agent].tone}>{AGENT[item.agent].label}</Badge>
            <span className="text-[11px] text-slate-500">{formatDay(item.createdAt)}</span>
          </div>
          <p className="text-sm font-medium text-slate-100">{item.title}</p>
          <p className="line-clamp-2 text-xs text-slate-400">{item.summary}</p>
          <p className="mt-1 text-[11px] text-slate-500">{item.subject}</p>
        </li>
      ))}
    </ul>
  );
}