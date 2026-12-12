"use client";

import {
  CalendarPlus,
  Check,
  FileText,
  Library,
  Loader2,
  Play,
  Scale,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { applyCard } from "@/lib/client/api";
import type { ActionCard, ActionCardType } from "@/lib/client/types";

const ICONS: Record<ActionCardType, LucideIcon> = {
  SCHEDULE_REVISION: CalendarPlus,
  OPEN_PLUTO_NOTE: FileText,
  OPEN_KABIR_PACK: Library,
  START_QUIZ: Play,
  ASK_UZI_RULE: Scale,
};

type CardState = "idle" | "loading" | "done" | "error";

interface CardButtonProps {
  card: ActionCard;
  studentId: string;
  onApplied: () => void;
}

function CardButton({ card, studentId, onApplied }: CardButtonProps) {
  const [state, setState] = useState<CardState>("idle");
  const [error, setError] = useState<string | null>(null);
  const Icon = ICONS[card.type];

  async function handleClick() {
    if (state === "loading" || state === "done") return;
    setState("loading");
    setError(null);
    try {
      await applyCard(studentId, card);
      setState("done");
      onApplied();
    } catch (err: unknown) {
      setState("error");
      setError(err instanceof Error ? err.message : "Could not apply this action.");
    }
  }

  return (
    <div className="fade-in-up">
      <button
        type="button"
        onClick={handleClick}
        disabled={state === "loading" || state === "done"}
        className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium ring-1 ring-inset transition ${
          state === "done"
            ? "bg-emerald-500/15 text-emerald-100 ring-emerald-400/40"
            : "bg-indigo-500/20 text-indigo-50 ring-indigo-400/40 hover:bg-indigo-500/35"
        } disabled:cursor-default`}
      >
        {state === "loading" ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : state === "done" ? (
          <Check className="h-4 w-4" />
        ) : (
          <Icon className="h-4 w-4" />
        )}
        {state === "done"
          ? card.type === "SCHEDULE_REVISION"
            ? "Added to My Plan"
            : "Done"
          : card.label}
      </button>
      {state === "error" && error && <p className="mt-1 text-xs text-rose-300">{error}</p>}
    </div>
  );
}

interface ActionCardsProps {
  cards: ActionCard[];
  studentId: string;
  onApplied: () => void;
}

export function ActionCards({ cards, studentId, onApplied }: ActionCardsProps) {
  if (cards.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {cards.map((card) => (
        <CardButton key={card.id} card={card} studentId={studentId} onApplied={onApplied} />
      ))}
    </div>
  );
}