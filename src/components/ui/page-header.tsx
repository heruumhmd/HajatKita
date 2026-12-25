import React from "react";

export type PageHeaderAccent = "soga" | "indigo" | "champagne" | "success";

const ACCENT_STYLES: Record<PageHeaderAccent, { iconBox: string; eyebrow: string }> = {
  soga: {
    iconBox: "bg-[#F8ECE9] text-[#8C3B2B]",
    eyebrow: "text-[#8C3B2B]",
  },
  indigo: {
    iconBox: "bg-[#EDF2F7] text-[#1E3A5F]",
    eyebrow: "text-[#1E3A5F]",
  },
  champagne: {
    iconBox: "bg-[#FBF5E8] text-[#855F22]",
    eyebrow: "text-[#855F22]",
  },
  success: {
    iconBox: "bg-[#ECFDF5] text-[#166534]",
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
      className="border-b border-[#E6DFD3] pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4 min-w-0"
    >
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${styles.iconBox}`}
            aria-hidden="true"
          >
            {icon}
          </span>
          {eyebrow ? (
            <p className={`text-[11px] font-semibold uppercase tracking-widest ${styles.eyebrow} truncate`}>
              {eyebrow}
            </p>
          ) : null}
        </div>
        <h1 className="font-serif text-2xl sm:text-[28px] lg:text-[30px] font-bold tracking-tight text-[#1C1917] leading-[1.18] min-w-0 break-words">
          {title}
        </h1>
        <p className="text-sm text-[#57534E] leading-relaxed max-w-2xl min-w-0 break-words">
          {description}
        </p>
      </div>

      {actions || meta ? (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto lg:max-w-[46%] lg:justify-end">
          {meta ? <div className="flex flex-wrap items-center gap-2">{meta}</div> : null}
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
    </section>
  );
}
