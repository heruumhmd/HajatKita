"use client";

import React from "react";
import { Coins, Trash2 } from "lucide-react";
import { LifeSavingsGoal, LifeSavingsDeposit } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";

interface HistoryModalProps {
  isOpen: boolean;
  targetGoal: LifeSavingsGoal | null;
  onClose: () => void;
  onDeleteDeposit: (goalId: string, deposit: LifeSavingsDeposit) => void;
}

export function HistoryModal({
  isOpen,
  targetGoal,
  onClose,
  onDeleteDeposit,
}: HistoryModalProps) {
  if (!targetGoal) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Riwayat Setoran — ${targetGoal.title}`}
      description="Seluruh catatan setoran yang masuk ke target tabungan ini."
      maxWidthClass="max-w-lg"
      footer={
        <div className="w-full flex items-center justify-between text-xs sm:text-sm font-bold">
          <span className="text-[#57534E]">Total Akumulasi</span>
          <span className="text-[#166534] font-mono tabular-nums">
            {formatRupiah(targetGoal.currentAmount)}
          </span>
        </div>
      }
    >
      <div className="space-y-2.5">
        {targetGoal.deposits.length === 0 ? (
          <div className="p-8 text-center bg-[#FAF8F5] rounded-xl border border-dashed border-[#D5CBB8] space-y-2">
            <Coins className="w-8 h-8 text-[#78716C] mx-auto" aria-hidden="true" />
            <p className="text-xs text-[#57534E]">Belum ada catatan setoran untuk impian ini.</p>
          </div>
        ) : (
          targetGoal.deposits.map((dep) => (
            <div
              key={dep.id}
              className="p-3.5 rounded-xl bg-[#FAF8F5] flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold font-mono tabular-nums text-[#166534] text-sm">
                    {formatRupiah(dep.amount)}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white text-[#57534E] border border-[#E6DFD3]">
                    {dep.contributor === "GROOM"
                      ? "Suami"
                      : dep.contributor === "BRIDE"
                      ? "Istri"
                      : "Bersama"}
                  </span>
                </div>
                <div className="text-[11px] text-[#57534E] mt-1 break-words">
                  <span>{dep.date}</span>
                  {dep.notes ? <span> · {dep.notes}</span> : null}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteDeposit(targetGoal.id, dep)}
                className="flex h-10 w-10 shrink-0 items-center justify-center text-[#57534E] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl transition-colors"
                title="Hapus setoran ini"
                aria-label={`Hapus setoran ${formatRupiah(dep.amount)}`}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
