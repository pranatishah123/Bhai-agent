import type { ReactNode } from "react";

interface SectionProps {
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}

export function Section({ title, icon, action, children }: SectionProps) {
  return (
    <section className="glass p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-100">
          {icon}
          {title}
        </h3>
        {action}
      </header>
      {children}
    </section>
  );
}