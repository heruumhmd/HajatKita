"use client";

import React from "react";
import { CAMERA_FILTERS, type CameraFilterId } from "@/lib/camera-filters";

interface FilterStripProps {
  activeFilter: CameraFilterId;
  onSelectFilter: (id: CameraFilterId) => void;
}

export function FilterStrip({ activeFilter, onSelectFilter }: FilterStripProps) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (idx + delta + CAMERA_FILTERS.length) % CAMERA_FILTERS.length;
    onSelectFilter(CAMERA_FILTERS[nextIdx].id);
  };

  return (
    <div
      className="flex items-center lg:justify-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 w-full min-w-0"
      role="radiogroup"
      aria-label="Pilih filter kamera film"
    >
      {CAMERA_FILTERS.map((preset, idx) => {
        const isSelected = activeFilter === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelectFilter(preset.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`min-h-[40px] sm:min-h-[44px] shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors border ${
              isSelected
                ? "bg-[#FAF8F5] text-[#141210] border-[#FAF8F5]"
                : "bg-[#221E1A] text-[#FAF8F5]/90 border-[#3A332C] hover:border-[#C29B52]"
            }`}
            title={preset.tagline}
          >
            <span
              className="h-3 w-3 rounded-full border border-black/20 shrink-0"
              style={{ backgroundColor: preset.swatchColor }}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">{preset.label}</span>
          </button>
        );
      })}
    </div>
  );
}
