"use client";

import React from "react";
import { Calendar, SlidersHorizontal } from "lucide-react";
import { CAMERA_FILTERS, type CameraFilterId } from "@/lib/camera-filters";

interface FilterStripProps {
  activeFilter: CameraFilterId;
  intensity: number;
  dateStamp: boolean;
  onSelectFilter: (id: CameraFilterId) => void;
  onChangeIntensity: (value: number) => void;
  onToggleDateStamp: () => void;
}

export function FilterStrip({
  activeFilter,
  intensity,
  dateStamp,
  onSelectFilter,
  onChangeIntensity,
  onToggleDateStamp,
}: FilterStripProps) {
  return (
    <div className="space-y-2.5 min-w-0">
      <div
        className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1"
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
              className={`min-h-[44px] shrink-0 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors border ${
                isSelected
                  ? "bg-[#FAF8F5] text-[#141210] border-[#FAF8F5]"
                  : "bg-[#221E1A] text-[#FAF8F5]/90 border-[#3A332C] hover:border-[#C29B52]"
              }`}
              title={preset.tagline}
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: preset.swatchColor }}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">{preset.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        {activeFilter !== "asli" ? (
          <div className="flex-1 min-w-[160px] flex items-center gap-2">
            <SlidersHorizontal
              className="w-3.5 h-3.5 text-[#C29B52] shrink-0"
              aria-hidden="true"
            />
            <label htmlFor="camera-filter-intensity" className="sr-only">
              Intensitas Filter
            </label>
            <input
              id="camera-filter-intensity"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(intensity * 100)}
              onChange={(e) => onChangeIntensity(Number(e.target.value) / 100)}
              className="flex-1 accent-[#C29B52] cursor-pointer"
            />
            <span className="text-[11px] font-mono tabular-nums text-[#E6DFD3] w-9 text-right">
              {Math.round(intensity * 100)}%
            </span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={onToggleDateStamp}
          aria-pressed={dateStamp}
          className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold border transition-colors shrink-0 ${
            dateStamp
              ? "bg-[#8C3B2B] text-white border-[#8C3B2B]"
              : "bg-[#221E1A] text-[#E6DFD3] border-[#3A332C] hover:border-[#C29B52]"
          }`}
        >
          <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Cap Tanggal</span>
        </button>
      </div>
    </div>
  );
}
