"use client";

import React from "react";
import { CAMERA_FILTERS, type CameraFilterId } from "@/lib/camera-filters";

interface FilterStripProps {
  activeFilter: CameraFilterId;
  onSelectFilter: (id: CameraFilterId) => void;
}

export function FilterStrip({ activeFilter, onSelectFilter }: FilterStripProps) {
  return (
    <div
      className="flex items-center lg:justify-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 w-full min-w-0"
      role="radiogroup"
      aria-label="Pilih filter kamera film"
    >
      {CAMERA_FILTERS.map((preset) => {
        const isSelected = activeFilter === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelectFilter(preset.id)}
            className={`min-h-[34px] sm:min-h-[36px] shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 text-[11px] sm:text-xs font-semibold transition-colors border ${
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
