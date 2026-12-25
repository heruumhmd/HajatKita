import React from "react";

export type PageHeaderAccent = "soga" | "indigo" | "champagne" | "success";

const ACCENT_STYLES: Record<PageHeaderAccent, { iconBox: string; eyebrow: string }> = {
  soga: {
    iconBox: "bg-[#F8ECE9] text-[#8C3B2B] border-[#E2AFA4]",
    eyebrow: "text-[#8C3B2B]",
  },
  indigo: {
    iconBox: "bg-[#EDF2F7] text-[#1E3A5F] border-[#B4C9DE]",
    eyebrow: "text-[#1E3A5F]",
  },
  champagne: {
    iconBox: "bg-[#FBF5E8] text-[#855F22] border-[#E8CF9A]",
    eyebrow: "text-[#855F22]",
  },
  success: {
    iconBox: "bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]",
    eyebrow: "text-[#166534]",
  },
};

export interface PageHeaderProps {
  icon: React.ReactNode;
  eyebrow?: string;
  title: string;
  description: string;
  accent?: PageHeaderAccent;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  id?: string;
}

export function PageHeader({
  icon,
  eyebrow,
  title,
  description,
  accent = "soga",
  actions,
  meta,
  id,
}: PageHeaderProps) {
  const styles = ACCENT_STYLES[accent];

  return (
    <section
      id={id}
      className="rounded-2xl border border-[#E6DFD3] bg-white p-4 sm:p-6 shadow-editorial-sm flex flex-col md:flex-row md:items-center justify-between gap-4 min-w-0"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${styles.iconBox}`}
          aria-hidden="true"
        >
          {icon}
        </div>
        <div className="min-w-0 space-y-0.5">
          {eyebrow ? (
            <p className={`text-[11px] font-semibold uppercase tracking-widest ${styles.eyebrow}`}>
              {eyebrow}
            </p>
          ) : null}
          <h1 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#1C1917] leading-tight min-w-0 break-words">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed min-w-0 break-words">
            {description}
          </p>
        </div>
      </div>

      {actions || meta ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full md:w-auto shrink-0">
          {meta}
          {actions}
        </div>
      ) : null}
    </section>
  );
}
