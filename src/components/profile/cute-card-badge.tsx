"use client";

import React, { memo } from "react";
import { CuteCard, getCuteCard } from "@/lib/cute-cards";
import { Check } from "lucide-react";

function EmblemMotif({
  motif,
  color,
  className = "w-5 h-5",
}: {
  motif: CuteCard["motif"];
  color: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {motif === "kawung" && (
        <>
          <ellipse cx="12" cy="7.5" rx="2.5" ry="4" />
          <ellipse cx="12" cy="16.5" rx="2.5" ry="4" />
          <ellipse cx="7.5" cy="12" rx="4" ry="2.5" />
          <ellipse cx="16.5" cy="12" rx="4" ry="2.5" />
          <circle cx="12" cy="12" r="1.2" fill={color} stroke="none" />
        </>
      )}
      {motif === "parang" && (
        <>
          <path d="M4 16 16 4" />
          <path d="M8 20 20 8" />
          <path d="M4 9 9 4" />
          <path d="M15 20 20 15" />
        </>
      )}
      {motif === "melati" && (
        <>
          <circle cx="12" cy="12" r="2.2" fill={color} stroke="none" />
          <circle cx="12" cy="6.5" r="2.5" />
          <circle cx="12" cy="17.5" r="2.5" />
          <circle cx="6.5" cy="12" r="2.5" />
          <circle cx="17.5" cy="12" r="2.5" />
        </>
      )}
      {motif === "siger" && (
        <>
          <path d="M3 17h18L19 9l-4 3-3-6-3 6-4-3-2 8Z" />
          <path d="M6 20h12" />
        </>
      )}
      {motif === "janur" && (
        <>
          <path d="M12 3v18" />
          <path d="M12 7c-3 0-5 2-5 5" />
          <path d="M12 7c3 0 5 2 5 5" />
          <path d="M12 13c-2.5 0-4.5 1.5-4.5 4" />
          <path d="M12 13c2.5 0 4.5 1.5 4.5 4" />
        </>
      )}
      {motif === "arch" && (
        <>
          <path d="M5 20V11a7 7 0 0 1 14 0v9" />
          <path d="M9 20v-6a3 3 0 0 1 6 0v6" />
          <path d="M3 20h18" />
        </>
      )}
      {motif === "lotus" && (
        <>
          <path d="M12 5c2.5 3.5 3 6.5 3 9a3 3 0 0 1-6 0c0-2.5.5-5.5 3-9Z" />
          <path d="M6 12c0 3 2.5 5 6 5" />
          <path d="M18 12c0 3-2.5 5-6 5" />
          <path d="M4 19h16" />
        </>
      )}
      {motif === "compass" && (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="m14.8 9.2-1.4 4.2-4.2 1.4 1.4-4.2 4.2-1.4Z" />
        </>
      )}
      {motif === "diamond" && (
        <>
          <path d="M12 3 21 12 12 21 3 12 12 3Z" />
          <path d="M12 8 16 12 12 16 8 12 12 8Z" />
        </>
      )}
      {motif === "crescent" && (
        <path d="M17.5 14.5A6.5 6.5 0 1 1 9.5 6.5a5 5 0 0 0 8 8Z" />
      )}
      {motif === "crown" && (
        <>
          <path d="M4 17 6 8l4 4 2-6 2 6 4-4 2 9H4Z" />
          <path d="M5 20h14" />
        </>
      )}
      {motif === "star" && (
        <path d="m12 3 2.4 5.5L20 9.3l-4.2 4 1.1 5.7L12 16.2 7.1 19l1.1-5.7L4 9.3l5.6-.8L12 3Z" />
      )}
    </svg>
  );
}

interface CuteCardItemProps {
  card: CuteCard;
  isSelected?: boolean;
  onSelect?: () => void;
  size?: "sm" | "md" | "lg";
}

export const CuteCardItem = memo(function CuteCardItem({
  card,
  isSelected = false,
  onSelect,
  size = "md",
}: CuteCardItemProps) {
  const isSm = size === "sm";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      aria-label={`Pilih emblem ${card.name} untuk ${card.roleLabel}`}
      className={`relative w-full text-left rounded-2xl border transition-colors p-3 flex flex-col justify-between ${
        card.theme.bgClass
      } ${
        isSelected
          ? `${card.theme.border} ring-2 ring-[#8C3B2B] shadow-editorial-sm`
          : "border-[#E6DFD3] hover:border-[#D5CBB8]"
      } ${isSm ? "min-h-[126px]" : "min-h-[144px]"}`}
    >
      {isSelected && (
        <span
          className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#8C3B2B] text-white flex items-center justify-center"
          aria-hidden="true"
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
      )}

      <div>
        <div className="flex items-center justify-between gap-2 mb-2 pr-6">
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${card.theme.badgeBg} ${card.theme.badgeText}`}
          >
            {card.roleLabel}
          </span>
          <EmblemMotif motif={card.motif} color={card.theme.accentHex} className="w-5 h-5 shrink-0" />
        </div>

        <p className="font-semibold text-[#1C1917] text-sm leading-tight">
          {card.name}
        </p>
        <p className="text-xs text-[#57534E] mt-0.5 line-clamp-1">
          {card.personality}
        </p>
      </div>

      <p className="mt-2 pt-2 border-t border-[#E6DFD3] text-[11px] italic text-[#57534E] leading-snug line-clamp-2">
        &ldquo;{card.quote}&rdquo;
      </p>
    </button>
  );
});

export function CuteAvatarBadge({
  cardId,
  name,
  role,
  size = "md",
}: {
  cardId?: string;
  name?: string;
  role?: "GROOM" | "BRIDE" | "COLLABORATOR";
  size?: "xs" | "sm" | "md" | "lg";
}) {
  const card = getCuteCard(cardId);
  const roleText =
    role === "BRIDE" ? "Calon Istri" : role === "GROOM" ? "Calon Suami" : undefined;
  const label = name
    ? `${name} — ${card.name}`
    : roleText
    ? `${card.name} (${roleText})`
    : card.name;

  if (size === "xs") {
    return (
      <div
        className={`w-6 h-6 rounded-full flex items-center justify-center border ${card.theme.border} ${card.theme.bgClass} shrink-0`}
        title={label}
        aria-label={label}
      >
        <EmblemMotif motif={card.motif} color={card.theme.accentHex} className="w-3.5 h-3.5" />
      </div>
    );
  }

  if (size === "sm") {
    return (
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center border ${card.theme.border} ${card.theme.bgClass} shrink-0`}
        title={label}
        aria-label={label}
      >
        <EmblemMotif motif={card.motif} color={card.theme.accentHex} className="w-4 h-4" />
      </div>
    );
  }

  if (size === "lg") {
    return (
      <div
        className={`w-16 h-16 rounded-2xl flex flex-col items-center justify-center border ${card.theme.border} ${card.theme.bgClass} shrink-0`}
        title={label}
        aria-label={label}
      >
        <EmblemMotif motif={card.motif} color={card.theme.accentHex} className="w-7 h-7" />
        <span className={`mt-0.5 text-[11px] font-bold tracking-wider ${card.theme.accent}`}>
          {card.monogram}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`w-10 h-10 rounded-xl flex items-center justify-center border ${card.theme.border} ${card.theme.bgClass} shrink-0`}
      title={label}
      aria-label={label}
    >
      <EmblemMotif motif={card.motif} color={card.theme.accentHex} className="w-5 h-5" />
    </div>
  );
}
