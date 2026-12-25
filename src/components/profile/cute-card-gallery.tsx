"use client";

import React, { useState, useMemo, useId } from "react";
import { CUTE_CARDS } from "@/lib/cute-cards";
import { CuteCardItem } from "./cute-card-badge";
import { Search } from "lucide-react";

interface CuteCardGalleryProps {
  selectedCardId?: string;
  onSelectCard: (cardId: string) => void;
  userRole?: "GROOM" | "BRIDE" | "COLLABORATOR";
}

export function CuteCardGallery({
  selectedCardId,
  onSelectCard,
  userRole,
}: CuteCardGalleryProps) {
  const [filter, setFilter] = useState<"ALL" | "GROOM" | "BRIDE">(
    userRole === "BRIDE" ? "BRIDE" : userRole === "GROOM" ? "GROOM" : "ALL"
  );
  const [search, setSearch] = useState("");
  const searchId = useId();

  const filteredCards = useMemo(() => {
    const query = search.trim().toLowerCase();
    return CUTE_CARDS.filter((card) => {
      const matchGender =
        filter === "ALL" ? true : card.gender === filter || card.gender === "BOTH";
      const matchSearch =
        query === "" ||
        card.name.toLowerCase().includes(query) ||
        card.personality.toLowerCase().includes(query) ||
        card.roleLabel.toLowerCase().includes(query);
      return matchGender && matchSearch;
    });
  }, [filter, search]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div
          className="flex items-center gap-1 bg-[#F3EFE8] p-1 rounded-xl text-xs font-semibold self-start"
          role="group"
          aria-label="Filter emblem"
        >
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            aria-pressed={filter === "ALL"}
            className={`px-3 py-1.5 rounded-lg transition-colors min-h-[36px] ${
              filter === "ALL"
                ? "bg-white text-[#1C1917] shadow-editorial-sm"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            Semua ({CUTE_CARDS.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("GROOM")}
            aria-pressed={filter === "GROOM"}
            className={`px-3 py-1.5 rounded-lg transition-colors min-h-[36px] ${
              filter === "GROOM"
                ? "bg-white text-[#1E3A5F] shadow-editorial-sm"
                : "text-[#57534E] hover:text-[#1E3A5F]"
            }`}
          >
            Pria
          </button>
          <button
            type="button"
            onClick={() => setFilter("BRIDE")}
            aria-pressed={filter === "BRIDE"}
            className={`px-3 py-1.5 rounded-lg transition-colors min-h-[36px] ${
              filter === "BRIDE"
                ? "bg-white text-[#8C3B2B] shadow-editorial-sm"
                : "text-[#57534E] hover:text-[#8C3B2B]"
            }`}
          >
            Wanita
          </button>
        </div>

        <div className="relative min-w-0 sm:w-48">
          <label htmlFor={searchId} className="sr-only">
            Cari emblem Nusantara
          </label>
          <Search
            className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id={searchId}
            type="text"
            placeholder="Cari emblem..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-base sm:text-xs font-medium pl-8 pr-3 py-2 bg-white border border-[#D5CBB8] rounded-xl text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#8C3B2B]"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto p-1 pr-1.5 border border-[#E6DFD3] rounded-2xl bg-[#FAF8F5]">
        {filteredCards.length === 0 ? (
          <div className="col-span-full py-8 text-center text-xs text-[#57534E]">
            Tidak ditemukan emblem dengan kata kunci &ldquo;{search}&rdquo;.
          </div>
        ) : (
          filteredCards.map((card) => (
            <CuteCardItem
              key={card.id}
              card={card}
              isSelected={selectedCardId === card.id}
              onSelect={() => onSelectCard(card.id)}
              size="sm"
            />
          ))
        )}
      </div>
    </div>
  );
}
