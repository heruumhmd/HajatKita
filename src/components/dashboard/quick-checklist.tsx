"use client";

import React from "react";
import { CheckSquare, Check, ArrowRight, User, Plus } from "lucide-react";
import Link from "next/link";
import { useWedding } from "@/context/wedding-context";
import { showToastSuccess, showToastInfo } from "@/lib/swal";

export function QuickChecklist() {
  const { checklist, toggleChecklist, requireAuth } = useWedding();
  const displayItems = checklist.slice(0, 5);

  return (
    <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#F8ECE9] border border-[#E2AFA4] flex items-center justify-center text-[#8C3B2B] shrink-0">
            <CheckSquare className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-[#1C1917] text-sm sm:text-base font-serif">
              Checklist Tugas Prioritas
            </h2>
            <p className="text-xs text-[#57534E]">
              Tugas yang harus diselesaikan bersama pasangan
            </p>
          </div>
        </div>

        <Link
          href="/timeline"
          className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-[#8C3B2B] hover:text-[#732F22]"
        >
          <span>Lihat Semua ({checklist.length})</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {displayItems.length === 0 ? (
        <div className="p-6 bg-[#FAF8F5] rounded-xl border border-dashed border-[#D5CBB8] text-center space-y-3">
          <p className="text-xs text-[#57534E]">Belum ada checklist tugas aktif saat ini.</p>
          <Link
            href="/timeline"
            className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Buka Peta Persiapan</span>
          </Link>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {displayItems.map((item) => {
            const isDone = item.status === "COMPLETED";

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireAuth()) return;
                    toggleChecklist(item.id);
                    if (!isDone) {
                      showToastSuccess(`Tugas selesai: "${item.title}".`);
                    } else {
                      showToastInfo(`Status tugas dikembalikan: "${item.title}".`);
                    }
                  }}
                  aria-pressed={isDone}
                  className={`w-full text-left flex items-start gap-3 p-3.5 min-h-[44px] rounded-xl border transition-colors ${
                    isDone
                      ? "bg-[#FAF8F5] border-[#E6DFD3] opacity-75"
                      : "bg-white hover:bg-[#FAF8F5] border-[#E6DFD3]"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 mt-0.5 ${
                      isDone
                        ? "bg-[#166534] border-[#166534] text-white"
                        : "border-[#D5CBB8] bg-white"
                    }`}
                    aria-hidden="true"
                  >
                    {isDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : null}
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      {item.isOfficialKUA ? (
                        <span className="text-[11px] font-semibold uppercase bg-[#FBF5E8] text-[#855F22] px-2 py-0.5 rounded-md">
                          KUA / Sipil
                        </span>
                      ) : null}
                      <span className="text-[11px] font-medium text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded-md">
                        {item.timelineTag}
                      </span>
                      <span className="text-[11px] font-medium text-[#57534E] inline-flex items-center gap-1 ml-auto">
                        <User className="w-3 h-3" aria-hidden="true" />
                        {item.assignedTo}
                      </span>
                    </div>

                    <p
                      className={`text-xs sm:text-sm font-semibold leading-snug break-words ${
                        isDone ? "line-through text-[#78716C]" : "text-[#1C1917]"
                      }`}
                    >
                      {item.title}
                    </p>
                    {item.description ? (
                      <p className="text-xs text-[#57534E] line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
