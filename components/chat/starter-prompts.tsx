"use client";

import { useState } from "react";

interface StarterPromptsProps {
  subjects: string[];
  disabled: boolean;
  onPick: (text: string) => void;
}

function buildPrompts(subject: string): string[] {
  return [
    `Plan my next 3 days for ${subject}`,
    `What should I study for ${subject}?`,
    `How much should I study for ${subject}?`,
    `How can I clear my ATKT in ${subject}?`,
    "Where am I weak right now and what should I fix first?",
    `What notes or Kabir packs have I already made for ${subject}?`,
  ];
}

export function StarterPrompts({ subjects, disabled, onPick }: StarterPromptsProps) {
  const [index, setIndex] = useState(0);
  const subject = subjects[index] ?? subjects[0] ?? "my subject";

  return (
    <div>
      {subjects.length > 1 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Subject:</span>
          {subjects.map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => setIndex(i)}
              className={`rounded-full px-3 py-1 text-xs ring-1 ring-inset transition ${
                i === index
                  ? "bg-indigo-500/30 text-white ring-indigo-400/50"
                  : "bg-white/5 text-slate-300 ring-white/10 hover:bg-white/10"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {buildPrompts(subject).map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onPick(prompt)}
            className="rounded-xl bg-white/5 px-4 py-3 text-left text-sm text-slate-200 ring-1 ring-inset ring-white/10 transition hover:bg-indigo-500/15 hover:ring-indigo-400/40 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}