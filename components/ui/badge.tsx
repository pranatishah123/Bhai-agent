import type { ReactNode } from "react";

export type Tone = "neutral" | "accent" | "good" | "warn" | "bad";

const TONES: Record<Tone, string> = {
  neutral: "bg-white/5 text-slate-300 ring-white/10",
  accent: "bg-indigo-500/15 text-indigo-200 ring-indigo-400/30",
  good: "bg-emerald-500/15 text-emerald-200 ring-emerald-400/30",
  warn: "bg-amber-500/15 text-amber-200 ring-amber-400/30",
  bad: "bg-rose-500/15 text-rose-200 ring-rose-400/30",
};

interface BadgeProps {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = "neutral", className = "", children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}