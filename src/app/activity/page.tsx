"use client";

import React, { useId, useState, useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  Search,
  Filter,
  Clock,
  Calendar,
  Wallet,
  Gift,
  CheckCircle2,
  Home,
  Sparkles,
  Users,
  ArrowLeft,
  ShieldCheck,
  User,
  HeartHandshake,
  RotateCcw,
  PlusCircle,
  Edit3,
  Trash2,
  LogIn,
  LogOut,
  CreditCard,
  Download,
  Copy,
  Check,
  MapPin,
  FileCheck2,
  X,
} from "lucide-react";
import { useWedding, autoDetectTypeAndModule } from "@/context/wedding-context";
import { formatExactDateTime, formatRelativeTime, parseActivityDate } from "@/lib/utils";
import { buildCsvDocument } from "@/lib/csv";
import { ActivityLog, ActivityActionType, ActivityModule } from "@/types";
import { showToastSuccess, showToastError, showToastInfo } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";

type ActionFilter = "ALL" | "CREATE" | "UPDATE" | "DELETE" | "AUTH" | "STATUS" | "PAYMENT" | "CLAIM";

export default function ActivityHistoryPage() {
  const { activityLogs, wedding } = useWedding();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedActionType, setSelectedActionType] = useState<ActionFilter>("ALL");
  const [selectedActor, setSelectedActor] = useState<"ALL" | "GROOM" | "BRIDE" | "COLLABORATOR">(
    "ALL"
  );
  const [selectedModule, setSelectedModule] = useState<string>("ALL");
  const [copiedAudit, setCopiedAudit] = useState(false);

  const searchId = useId();
  const moduleId = useId();

  const normalizedLogs = useMemo(() => {
    const raw = Array.isArray(activityLogs) ? activityLogs : [];
    return raw.map((log) => {
      const detected = autoDetectTypeAndModule(log.action);
      return {
        ...log,
        actionType: log.actionType || detected.actionType,
        module: log.module || detected.module,
      };
    });
  }, [activityLogs]);

  const stats = useMemo(() => {
    let creates = 0;
    let updates = 0;
    let deletes = 0;
    let auths = 0;
    let statuses = 0;

    for (const log of normalizedLogs) {
      const type = log.actionType;
      if (type === "CREATE") creates++;
      else if (type === "UPDATE") updates++;
      else if (type === "DELETE") deletes++;
      else if (type === "LOGIN" || type === "LOGOUT") auths++;
      else if (type === "STATUS" || type === "PAYMENT" || type === "CLAIM") statuses++;
    }

    return { total: normalizedLogs.length, creates, updates, deletes, auths, statuses };
  }, [normalizedLogs]);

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
            Transaksi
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
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded-md">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            Aktivitas
          </span>
        );
    }
  };

  const getModuleIcon = (module?: ActivityModule, actionText?: string) => {
    if (module === "SAVINGS" || module === "LIFE_SAVINGS" || module === "BUDGET") {
      return <Wallet className="w-4 h-4 text-[#166534]" aria-hidden="true" />;
    }
    if (module === "SESERAHAN") {
      return <Gift className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />;
    }
    if (module === "CHECKLIST" || module === "RUNDOWN") {
      return <CheckCircle2 className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />;
    }
    if (module === "GUESTS") {
      return <Users className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />;
    }
    if (module === "POST_WEDDING") {
      return <Home className="w-4 h-4 text-[#855F22]" aria-hidden="true" />;
    }
    if (module === "VENDORS") {
      return <ShieldCheck className="w-4 h-4 text-[#166534]" aria-hidden="true" />;
    }
    if (module === "ADMINISTRATION") {
      return <FileCheck2 className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />;
    }
    if (module === "ALIGNMENT") {
      return <HeartHandshake className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />;
    }
    if (module === "AUTH" || module === "PROFILE" || module === "WORKSPACE") {
      return <User className="w-4 h-4 text-[#57534E]" aria-hidden="true" />;
    }

    const text = (actionText || "").toLowerCase();
    if (text.includes("tabungan") || text.includes("budget") || text.includes("anggaran")) {
      return <Wallet className="w-4 h-4 text-[#166534]" aria-hidden="true" />;
    }
    if (text.includes("seserahan")) {
      return <Gift className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />;
    }
    if (text.includes("tugas") || text.includes("checklist") || text.includes("rundown")) {
      return <CheckCircle2 className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />;
    }
    if (text.includes("tamu") || text.includes("rsvp") || text.includes("amplop")) {
      return <Users className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />;
    }
    if (text.includes("kado") || text.includes("wishlist")) {
      return <Home className="w-4 h-4 text-[#855F22]" aria-hidden="true" />;
    }
    if (text.includes("vendor")) {
      return <ShieldCheck className="w-4 h-4 text-[#166534]" aria-hidden="true" />;
    }
    return <Sparkles className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />;
  };

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case "GROOM":
        return (
          <span className="text-[11px] font-semibold text-[#1E3A5F] bg-[#EDF2F7] px-2 py-0.5 rounded-full">
            Suami
          </span>
        );
      case "BRIDE":
        return (
          <span className="text-[11px] font-semibold text-[#8C3B2B] bg-[#F8ECE9] px-2 py-0.5 rounded-full">
            Istri
          </span>
        );
      case "COLLABORATOR":
        return (
          <span className="text-[11px] font-semibold text-[#855F22] bg-[#FBF5E8] px-2 py-0.5 rounded-full">
            Tamu
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-semibold text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded-full">
            Pengguna
          </span>
        );
    }
  };

  const filteredLogs = useMemo(() => {
    return normalizedLogs.filter((log) => {
      if (!log) return false;
      if (selectedActionType !== "ALL") {
        if (selectedActionType === "AUTH") {
          if (log.actionType !== "LOGIN" && log.actionType !== "LOGOUT") return false;
        } else if (selectedActionType === "STATUS") {
          if (
            log.actionType !== "STATUS" &&
            log.actionType !== "PAYMENT" &&
            log.actionType !== "CLAIM"
          ) {
            return false;
          }
        } else if (log.actionType !== selectedActionType) {
          return false;
        }
      }
      if (selectedActor !== "ALL" && log.userRole !== selectedActor) {
        return false;
      }
      if (selectedModule !== "ALL" && log.module !== selectedModule) {
        const text = (log.action || "").toLowerCase();
        if (selectedModule === "SESERAHAN" && !text.includes("seserahan")) return false;
        if (selectedModule === "SAVINGS" && !text.includes("tabungan") && !text.includes("setoran"))
          return false;
        if (selectedModule === "BUDGET" && !text.includes("anggaran") && !text.includes("budget"))
          return false;
        if (selectedModule === "CHECKLIST" && !text.includes("tugas") && !text.includes("checklist"))
          return false;
        if (selectedModule === "RUNDOWN" && !text.includes("rundown") && !text.includes("agenda"))
          return false;
        if (
          selectedModule === "GUESTS" &&
          !text.includes("tamu") &&
          !text.includes("rsvp") &&
          !text.includes("amplop")
        )
          return false;
        if (selectedModule === "POST_WEDDING" && !text.includes("wishlist") && !text.includes("kado"))
          return false;
        if (selectedModule === "VENDORS" && !text.includes("vendor") && !text.includes("kontrak"))
          return false;
        if (selectedModule === "ADMINISTRATION" && !text.includes("kua") && !text.includes("berkas"))
          return false;
        if (selectedModule === "ALIGNMENT" && !text.includes("pranikah") && !text.includes("topik"))
          return false;
        if (
          selectedModule === "AUTH" &&
          !text.includes("login") &&
          !text.includes("logout") &&
          !text.includes("masuk") &&
          !text.includes("keluar")
        )
          return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        return (
          (log.userName || "").toLowerCase().includes(query) ||
          (log.action || "").toLowerCase().includes(query) ||
          (log.details || "").toLowerCase().includes(query) ||
          (log.module || "").toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [normalizedLogs, selectedActionType, selectedActor, selectedModule, searchQuery]);

  const groupedLogs = useMemo(() => {
    const groups: Record<string, ActivityLog[]> = {};
    const dayKeyFmt = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" });
    const displayFmt = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    });
    const now = new Date();
    const todayKey = dayKeyFmt.format(now);
    const yesterdayKey = dayKeyFmt.format(new Date(now.getTime() - 24 * 60 * 60 * 1000));

    for (const log of filteredLogs) {
      const d = parseActivityDate(log.timestamp || log.createdAt);
      let groupKey = "Riwayat Awal";
      if (d) {
        const logKey = dayKeyFmt.format(d);
        if (logKey === todayKey) groupKey = "Hari Ini";
        else if (logKey === yesterdayKey) groupKey = "Kemarin";
        else groupKey = displayFmt.format(d);
      }
      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(log);
    }
    return groups;
  }, [filteredLogs]);

  const handleCopyAuditSummary = async () => {
    if (filteredLogs.length === 0) {
      showToastInfo("Tidak ada riwayat aktivitas untuk disalin.");
      return;
    }
    const lines = filteredLogs.map((log, idx) => {
      const time = formatExactDateTime(log.timestamp || log.createdAt) || log.timeAgo || "-";
      const type = log.actionType || "AKTIVITAS";
      const role = log.userRole === "GROOM" ? "Suami" : log.userRole === "BRIDE" ? "Istri" : "Tamu";
      return `${idx + 1}. [${time}] [${type}] ${log.userName} (${role}): ${log.action}${
        log.details ? ` - Detail: ${log.details}` : ""
      }`;
    });
    const header = `AUDIT TRAIL PERSIAPAN PERNIKAHAN: ${wedding.groomName || "Suami"} & ${
      wedding.brideName || "Istri"
    }\nTotal Aktivitas: ${filteredLogs.length}\nDicetak pada: ${new Date().toLocaleString(
      "id-ID",
      { timeZone: "Asia/Jakarta" }
    )} WIB\n----------------------------------------\n\n`;
    if (navigator?.clipboard) {
      try {
        await navigator.clipboard.writeText(header + lines.join("\n"));
        setCopiedAudit(true);
        showToastSuccess("Ringkasan jejak audit berhasil disalin.");
        window.setTimeout(() => setCopiedAudit(false), 2000);
      } catch {
        showToastError("Gagal menyalin ringkasan audit ke clipboard.");
      }
    }
  };

  const handleDownloadCsv = () => {
    if (filteredLogs.length === 0) {
      showToastInfo("Tidak ada riwayat aktivitas untuk diunduh.");
      return;
    }
    const headers = [
      "No",
      "Waktu (WIB)",
      "Tipe Aksi",
      "Modul",
      "Pelaku",
      "Peran",
      "Aktivitas",
      "Rincian",
    ];
    const rows = filteredLogs.map((log, i) => [
      i + 1,
      formatExactDateTime(log.timestamp || log.createdAt) || log.timeAgo || "",
      log.actionType || "UPDATE",
      log.module || "WEDDING",
      log.userName || "",
      log.userRole || "",
      log.action || "",
      log.details || "",
    ]);
    const csv = buildCsvDocument(headers, rows);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `Live_Audit_HajatKita_${new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(
        new Date()
      )}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToastSuccess("Berkas audit CSV berhasil diunduh.");
  };

  const groomName = wedding.groomName || "Suami";
  const brideName = wedding.brideName || "Istri";
  const hasFilters =
    selectedActionType !== "ALL" ||
    selectedActor !== "ALL" ||
    selectedModule !== "ALL" ||
    Boolean(searchQuery);

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="indigo"
        icon={<Activity className="w-4 h-4" />}
        eyebrow="Live Audit"
        title="Riwayat Aktivitas & Linimasa"
        description="Transparansi penuh setiap perubahan data, pembayaran, dan sesi akun bersama pasangan."
        actions={
          <>
            <Link
              href="/timeline"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] transition-colors whitespace-nowrap"
            >
              <MapPin className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />
              <span>Peta Persiapan</span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />
              <span>Dashboard</span>
            </Link>
          </>
        }
      />

      {/* Metric Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {(
          [
            { key: "ALL", label: "Total Jejak", sub: "Semua aksi", value: stats.total },
            { key: "CREATE", label: "Tambah", sub: "Item baru", value: stats.creates },
            { key: "UPDATE", label: "Ubah", sub: "Pembaruan", value: stats.updates },
            { key: "DELETE", label: "Hapus", sub: "Penghapusan", value: stats.deletes },
            { key: "AUTH", label: "Sesi Akun", sub: "Login/Logout", value: stats.auths },
            { key: "STATUS", label: "Status", sub: "Selesai/Bayar", value: stats.statuses },
          ] as const
        ).map((tile) => {
          const active = selectedActionType === tile.key;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => setSelectedActionType(tile.key)}
              className={`p-3.5 rounded-2xl border text-left transition-colors min-h-[84px] ${
                active
                  ? "bg-[#8C3B2B] text-white border-[#8C3B2B]"
                  : "bg-white hover:bg-[#FAF8F5] border-[#E6DFD3] text-[#1C1917]"
              }`}
            >
              <span
                className={`text-[11px] font-semibold uppercase tracking-wider block ${
                  active ? "text-white/85" : "text-[#57534E]"
                }`}
              >
                {tile.label}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums block mt-1">
                {tile.value}
              </span>
              <span
                className={`text-[11px] block mt-0.5 ${
                  active ? "text-white/80" : "text-[#57534E]"
                }`}
              >
                {tile.sub}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter & Export Panel */}
      <section className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DFD3] shadow-editorial-sm space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0">
            <label htmlFor={searchId} className="sr-only">
              Cari riwayat aktivitas
            </label>
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78716C]"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="text"
              placeholder="Cari aktivitas (contoh: login, hapus, seserahan, setoran)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl pl-10 pr-10 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3EFE8]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyAuditSummary}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F5] hover:bg-[#F3EFE8] rounded-xl border border-[#D5CBB8] transition-colors whitespace-nowrap"
            >
              {copiedAudit ? (
                <Check className="w-4 h-4 text-[#166534]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
              )}
              <span>{copiedAudit ? "Disalin" : "Salin Teks"}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#8C3B2B] bg-[#F8ECE9] hover:bg-[#F1D7D1] rounded-xl transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </button>

            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedActionType("ALL");
                  setSelectedActor("ALL");
                  setSelectedModule("ALL");
                  setSearchQuery("");
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-xl transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E6DFD3]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E] mr-1">
              <Filter className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />
              Pelaku:
            </span>
            {(
              [
                { id: "ALL", label: "Semua" },
                { id: "GROOM", label: `${groomName.split(" ")[0]} (Suami)` },
                { id: "BRIDE", label: `${brideName.split(" ")[0]} (Istri)` },
                { id: "COLLABORATOR", label: "Tamu" },
              ] as const
            ).map((actor) => (
              <button
                key={actor.id}
                type="button"
                onClick={() => setSelectedActor(actor.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  selectedActor === actor.id
                    ? "bg-[#1C1917] text-white"
                    : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                {actor.label}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-56 shrink-0">
            <label htmlFor={moduleId} className="sr-only">
              Filter berdasarkan modul
            </label>
            <select
              id={moduleId}
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2 font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="ALL">Semua Modul</option>
              <option value="SAVINGS">Tabungan Bersama</option>
              <option value="LIFE_SAVINGS">Tabungan Masa Depan</option>
              <option value="BUDGET">Pos Anggaran</option>
              <option value="CHECKLIST">Peta Persiapan</option>
              <option value="RUNDOWN">Rundown Acara</option>
              <option value="SESERAHAN">Seserahan</option>
              <option value="GUESTS">Tamu &amp; Amplop</option>
              <option value="POST_WEDDING">Pasca-Nikah</option>
              <option value="VENDORS">Proteksi Vendor</option>
              <option value="ADMINISTRATION">Administrasi KUA</option>
              <option value="ALIGNMENT">Pojok Bicara</option>
              <option value="AUTH">Sesi Akun</option>
              <option value="PROFILE">Profil Mempelai</option>
              <option value="WORKSPACE">Duo Workspace</option>
            </select>
          </div>
        </div>
      </section>

      {/* Grouped Activity Feed */}
      <div className="space-y-6">
        {filteredLogs.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 border border-dashed border-[#D5CBB8] text-center space-y-3">
            <Activity className="w-8 h-8 text-[#78716C] mx-auto" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#1C1917] font-serif">
              Tidak Ada Riwayat yang Cocok
            </h2>
            <p className="text-xs text-[#57534E] max-w-sm mx-auto">
              {hasFilters
                ? "Tidak ada jejak audit yang sesuai dengan filter Anda."
                : "Setiap tindakan tambah, ubah, hapus, dan sesi login akan tercatat otomatis di sini."}
            </p>
          </div>
        ) : (
          Object.entries(groupedLogs).map(([groupTitle, logs]) => (
            <section key={groupTitle} className="space-y-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
                <h2 className="text-xs sm:text-sm font-bold text-[#1C1917] uppercase tracking-wider font-serif">
                  {groupTitle}
                </h2>
                <span className="text-[11px] font-semibold text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded-full tabular-nums">
                  {logs.length}
                </span>
                <div className="flex-1 h-px bg-[#E6DFD3]" aria-hidden="true" />
              </div>

              <div className="space-y-2.5">
                {logs.map((log) => {
                  const relative = formatRelativeTime(
                    log.timestamp || log.createdAt,
                    log.timeAgo || "Baru saja"
                  );
                  const exact = formatExactDateTime(log.timestamp || log.createdAt);

                  return (
                    <article
                      key={log.id}
                      className="bg-white rounded-2xl p-4 border border-[#E6DFD3] shadow-editorial-sm flex flex-col sm:flex-row sm:items-start justify-between gap-3 min-w-0"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-xl bg-[#FAF8F5] flex items-center justify-center shrink-0 mt-0.5">
                          {getModuleIcon(log.module, log.action)}
                        </div>

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-xs sm:text-sm text-[#1C1917]">
                              {log.userName}
                            </span>
                            {getRoleBadge(log.userRole)}
                            {getActionBadge(log.actionType)}
                            {log.module ? (
                              <span className="text-[11px] font-mono text-[#57534E] bg-[#FAF8F5] px-2 py-0.5 rounded-md uppercase">
                                {log.module}
                              </span>
                            ) : null}
                          </div>

                          <p className="text-xs sm:text-sm font-medium text-[#1C1917] leading-snug break-words">
                            {log.action}
                          </p>

                          {log.details ? (
                            <p className="p-2.5 bg-[#FAF8F5] rounded-xl text-xs text-[#57534E] leading-relaxed break-words">
                              {log.details}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start border-t sm:border-t-0 pt-2 sm:pt-0 border-[#E6DFD3] shrink-0 gap-1">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C3B2B] bg-[#F8ECE9] px-2.5 py-0.5 rounded-lg whitespace-nowrap">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {relative}
                        </span>
                        {exact ? (
                          <span className="font-mono text-[11px] text-[#57534E] tabular-nums whitespace-nowrap">
                            {exact}
                          </span>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
