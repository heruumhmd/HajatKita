"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  Clock,
  CheckCircle2,
  Wallet,
  Gift,
  Home,
  Sparkles,
  ArrowRight,
  PlusCircle,
  Edit3,
  Trash2,
  LogIn,
  LogOut,
  CreditCard,
  Users,
  ShieldCheck,
  User,
  HeartHandshake,
  FileCheck2,
} from "lucide-react";
import { useWedding, autoDetectTypeAndModule } from "@/context/wedding-context";
import { formatExactDateTime, formatRelativeTime } from "@/lib/utils";
import { ActivityActionType, ActivityModule } from "@/types";

export function ActivityFeed() {
  const { activityLogs } = useWedding();

  const getActionBadge = (actionType?: ActivityActionType) => {
    switch (actionType) {
      case "CREATE":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534] bg-[#ECFDF5] px-2 py-0.5 rounded-md">
            <PlusCircle className="w-3 h-3" aria-hidden="true" />
            Tambah
          </span>
        );
      case "UPDATE":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#855F22] bg-[#FBF5E8] px-2 py-0.5 rounded-md">
            <Edit3 className="w-3 h-3" aria-hidden="true" />
            Ubah
          </span>
        );
      case "DELETE":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#991B1B] bg-[#FEF2F2] px-2 py-0.5 rounded-md">
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            Hapus
          </span>
        );
      case "LOGIN":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] bg-[#EDF2F7] px-2 py-0.5 rounded-md">
            <LogIn className="w-3 h-3" aria-hidden="true" />
            Login
          </span>
        );
      case "LOGOUT":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded-md">
            <LogOut className="w-3 h-3" aria-hidden="true" />
            Logout
          </span>
        );
      case "STATUS":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] bg-[#EDF2F7] px-2 py-0.5 rounded-md">
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            Status
          </span>
        );
      case "PAYMENT":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534] bg-[#ECFDF5] px-2 py-0.5 rounded-md">
            <CreditCard className="w-3 h-3" aria-hidden="true" />
            Bayar
          </span>
        );
      case "CLAIM":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C3B2B] bg-[#F8ECE9] px-2 py-0.5 rounded-md">
            <Gift className="w-3 h-3" aria-hidden="true" />
            Klaim
          </span>
        );
      default:
        return null;
    }
  };

  const getActionIcon = (module?: ActivityModule, actionText?: string) => {
    if (module === "SAVINGS" || module === "LIFE_SAVINGS" || module === "BUDGET") {
      return <Wallet className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />;
    }
    if (module === "SESERAHAN") {
      return <Gift className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />;
    }
    if (module === "CHECKLIST" || module === "RUNDOWN") {
      return <CheckCircle2 className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />;
    }
    if (module === "GUESTS") {
      return <Users className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />;
    }
    if (module === "POST_WEDDING") {
      return <Home className="w-3.5 h-3.5 text-[#855F22]" aria-hidden="true" />;
    }
    if (module === "VENDORS") {
      return <ShieldCheck className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />;
    }
    if (module === "ADMINISTRATION") {
      return <FileCheck2 className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />;
    }
    if (module === "ALIGNMENT") {
      return <HeartHandshake className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />;
    }
    if (module === "AUTH" || module === "PROFILE" || module === "WORKSPACE") {
      return <User className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />;
    }

    const text = (actionText || "").toLowerCase();
    if (
      text.includes("tabungan") ||
      text.includes("setoran") ||
      text.includes("budget") ||
      text.includes("anggaran")
    ) {
      return <Wallet className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />;
    }
    if (text.includes("seserahan")) {
      return <Gift className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />;
    }
    if (
      text.includes("selesai") ||
      text.includes("tugas") ||
      text.includes("tamu") ||
      text.includes("kehadiran")
    ) {
      return <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />;
    }
    if (text.includes("kado") || text.includes("wishlist")) {
      return <Home className="w-3.5 h-3.5 text-[#855F22]" aria-hidden="true" />;
    }
    return <Sparkles className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />;
  };

  return (
    <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#EDF2F7] border border-[#B4C9DE] flex items-center justify-center text-[#1E3A5F] shrink-0">
            <Activity className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-[#1C1917] text-sm sm:text-base font-serif">
              Aktivitas Pasangan
            </h2>
            <p className="text-xs text-[#57534E]">
              Jejak perubahan terbaru di ruang kerja Anda
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#166534] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" aria-hidden="true" />
          Live Audit
        </span>
      </div>

      <div className="space-y-2.5">
        {activityLogs.length === 0 ? (
          <div className="p-6 bg-[#FAF8F5] rounded-xl border border-dashed border-[#D5CBB8] text-center text-xs text-[#57534E] space-y-1">
            <p className="font-semibold text-[#1C1917]">Belum Ada Riwayat Aktivitas</p>
            <p>
              Setiap perubahan yang Anda atau pasangan lakukan akan otomatis tercatat di sini.
            </p>
          </div>
        ) : (
          activityLogs.slice(0, 5).map((log) => {
            const detected = autoDetectTypeAndModule(log.action);
            const actionType = log.actionType || detected.actionType;
            const activityModule = log.module || detected.module;
            const relativeTime = formatRelativeTime(
              log.timestamp || log.createdAt,
              log.timeAgo || "Baru saja"
            );
            const exactTime = formatExactDateTime(log.timestamp || log.createdAt);

            return (
              <div
                key={log.id}
                className="flex items-start gap-3 p-3 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE8] transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-white border border-[#E6DFD3] flex items-center justify-center shrink-0 mt-0.5">
                  {getActionIcon(activityModule, log.action)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                    <strong className="font-semibold text-xs text-[#1C1917]">{log.userName}</strong>
                    {getActionBadge(actionType)}
                  </div>

                  <p className="text-xs text-[#1C1917] leading-snug break-words">{log.action}</p>

                  {log.details ? (
                    <p className="text-[11px] text-[#57534E] mt-0.5 line-clamp-1 italic">
                      {log.details}
                    </p>
                  ) : null}

                  <div className="flex items-center gap-2 text-[11px] text-[#57534E] mt-1 flex-wrap">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Clock className="w-3 h-3 text-[#8C3B2B]" aria-hidden="true" />
                      {relativeTime}
                    </span>
                    {exactTime ? (
                      <span className="font-mono tabular-nums text-[#78716C]">{exactTime}</span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {activityLogs.length > 0 ? (
        <div className="pt-3.5 mt-3 border-t border-[#E6DFD3] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#57534E] font-medium tabular-nums">
            Total {activityLogs.length} aktivitas terekam
          </span>
          <Link
            href="/activity"
            className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-[#8C3B2B] hover:text-[#732F22]"
          >
            <span>Buka Linimasa</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </section>
  );
}
