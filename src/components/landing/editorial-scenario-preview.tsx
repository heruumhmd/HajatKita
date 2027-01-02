"use client";

import React, { useState } from "react";
import { CheckCircle2, CheckSquare, HeartHandshake, Users, Wallet } from "lucide-react";

const TABS = [
  {
    id: "finance",
    label: "Tabungan & Anggaran",
    icon: Wallet,
    title: "Setiap pos tabungan dan anggaran terpantau jelas",
    description:
      "Catat kontribusi tabungan bersama, alokasikan pos anggaran venue hingga dokumentasi, dan lihat sisa dana secara transparan.",
    bullets: [
      "Progres tabungan otomatis terhitung dari setiap setoran",
      "Perbandingan alokasi vs realisasi anggaran per kategori",
      "Kalkulator KPR, pendidikan, haji, dan dana darurat pasca-nikah",
    ],
  },
  {
    id: "checklist",
    label: "KUA & Seserahan",
    icon: CheckSquare,
    title: "Persiapan administrasi dan adat tanpa terlewat",
    description:
      "Checklist dokumen KUA resmi terstruktur bersama daftar kotak seserahan dan wishlist kebutuhan rumah tangga.",
    bullets: [
      "Alur persyaratan surat nikah KUA berurutan",
      "Pengelompokan seserahan per kotak dengan status pembelian",
      "Checklist timeline berdasarkan rentang waktu menuju hari H",
    ],
  },
  {
    id: "guests",
    label: "Tamu & Undangan",
    icon: Users,
    title: "Kelola kuota keluarga, RSVP, dan registry kado",
    description:
      "Atur kuota tamu kedua pihak, bagikan tautan undangan publik dengan RSVP online, serta daftar kado yang bisa diklaim tamu.",
    bullets: [
      "Tautan undangan publik khusus pasangan dengan konfirmasi kehadiran",
      "Registry kado publik dengan status klaim real-time tanpa ganda",
      "Pencatatan amplop dan kirim pesan WhatsApp langsung dari daftar tamu",
    ],
  },
  {
    id: "sync",
    label: "Sinkronisasi Pasangan",
    icon: HeartHandshake,
    title: "Satu ruang kerja yang sama di setiap perangkat",
    description:
      "Hubungkan akun Anda dan pasangan menggunakan kode undangan. Setiap perubahan tersimpan di server dan otomatis selaras di ponsel maupun laptop.",
    bullets: [
      "Login Google aman tanpa kata sandi lokal",
      "Sinkronisasi lintas perangkat berbasis versi (mencegah data tertimpa)",
      "Riwayat aktivitas lengkap dan ekspor laporan CSV yang aman",
    ],
  },
] as const;

function ScenarioIllustration({ tabId }: { tabId: (typeof TABS)[number]["id"] }) {
  if (tabId === "finance") {
    return (
      <div className="rounded-xl bg-[#FAF8F5] p-4 sm:p-5 space-y-3" aria-hidden="true">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#855F22]">
          <span>Struktur Rasio 70/30</span>
          <span className="font-mono">Contoh Alokasi</span>
        </div>
        <div className="space-y-2.5 text-xs">
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-medium text-[#1C1917]">Resepsi &amp; Vendor</span>
              <span className="font-mono font-semibold tabular-nums text-[#8C3B2B]">Maks. 70%</span>
            </div>
            <div className="h-2 rounded-full bg-[#E6DFD3] overflow-hidden">
              <div className="h-full w-[70%] rounded-full bg-[#8C3B2B]" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-medium text-[#1C1917]">Dana Pasca-Nikah</span>
              <span className="font-mono font-semibold tabular-nums text-[#166534]">Min. 30%</span>
            </div>
            <div className="h-2 rounded-full bg-[#E6DFD3] overflow-hidden">
              <div className="h-full w-[30%] rounded-full bg-[#166534]" />
            </div>
          </div>
        </div>
        <div className="pt-2 border-t border-[#E6DFD3] flex items-center justify-between text-xs text-[#57534E]">
          <span>Simulasi KPR · Pendidikan · Haji · Darurat</span>
          <span className="font-semibold tabular-nums text-[#1C1917]">4 Kalkulator</span>
        </div>
      </div>
    );
  }

  if (tabId === "checklist") {
    const steps = [
      { label: "Pengantar RT/RW & Kelurahan", tag: "N1–N4", done: true },
      { label: "Pemeriksaan Puskesmas & Elsimil", tag: "BKKBN", done: true },
      { label: "Pendaftaran SIMKAH 4.0", tag: "KUA", done: false },
    ];
    return (
      <div className="rounded-xl bg-[#FAF8F5] p-4 sm:p-5 space-y-2.5" aria-hidden="true">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#855F22]">
          Alur Berkas Resmi
        </p>
        <ul className="divide-y divide-[#E6DFD3]">
          {steps.map((s) => (
            <li key={s.label} className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className={s.done ? "text-[#166534] font-semibold" : "text-[#1C1917] font-medium"}>
                {s.label}
              </span>
              <span
                className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold shrink-0 ${
                  s.done ? "bg-[#ECFDF5] text-[#166534]" : "bg-[#F3EFE8] text-[#57534E]"
                }`}
              >
                {s.tag}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (tabId === "guests") {
    const pillars = [
      { name: "Mempelai Pria", share: "Porsi 1" },
      { name: "Mempelai Wanita", share: "Porsi 2" },
      { name: "Orang Tua Pria", share: "Porsi 3" },
      { name: "Orang Tua Wanita", share: "Porsi 4" },
    ];
    return (
      <div className="rounded-xl bg-[#FAF8F5] p-4 sm:p-5 space-y-3" aria-hidden="true">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#855F22]">
          Pembagian Kuota 4 Pilar
        </p>
        <div className="grid grid-cols-2 gap-2">
          {pillars.map((p) => (
            <div key={p.name} className="rounded-lg bg-white px-3 py-2.5 text-xs">
              <p className="text-[11px] text-[#57534E] font-mono">{p.share}</p>
              <p className="font-semibold text-[#1C1917] mt-0.5">{p.name}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[#57534E] pt-1 border-t border-[#E6DFD3]">
          Terhubung langsung ke RSVP online &amp; registry kado tanpa duplikasi.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-[#FAF8F5] p-4 sm:p-5 space-y-2.5" aria-hidden="true">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#855F22]">
        Jejak Perubahan Bersama
      </p>
      <ul className="divide-y divide-[#E6DFD3] text-xs">
        <li className="py-2 flex items-center justify-between gap-2">
          <span className="font-medium text-[#1C1917]">Pos anggaran vendor diperbarui</span>
          <span className="px-2 py-0.5 rounded-md bg-[#FBF5E8] text-[#855F22] font-semibold shrink-0">Ubah</span>
        </li>
        <li className="py-2 flex items-center justify-between gap-2">
          <span className="font-medium text-[#1C1917]">Setoran tabungan bersama dicatat</span>
          <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#166534] font-semibold shrink-0">Tambah</span>
        </li>
        <li className="py-2 flex items-center justify-between gap-2">
          <span className="font-medium text-[#1C1917]">Konfirmasi RSVP tamu diterima</span>
          <span className="px-2 py-0.5 rounded-md bg-[#EDF2F7] text-[#1E3A5F] font-semibold shrink-0">Status</span>
        </li>
      </ul>
    </div>
  );
}

export function EditorialScenarioPreview() {
  const [activeId, setActiveId] = useState<(typeof TABS)[number]["id"]>("finance");
  const active = TABS.find((tab) => tab.id === activeId) ?? TABS[0];
  const Icon = active.icon;

  return (
    <section
      id="fitur"
      aria-labelledby="walkthrough-heading"
      className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20"
    >
      <div className="max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22]">
          Ringkasan Fitur
        </p>
        <h2
          id="walkthrough-heading"
          className="mt-2 font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917]"
        >
          Seluruh alur perencanaan dalam satu tempat yang tenang
        </h2>
      </div>

      <div
        role="tablist"
        aria-label="Modul HajatKita"
        className="mt-8 flex flex-wrap gap-2 border-b border-[#E6DFD3] pb-3"
      >
        {TABS.map((tab, idx) => {
          const TabIcon = tab.icon;
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              id={`scenario-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls="scenario-tabpanel"
              onClick={() => setActiveId(tab.id)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                const delta = e.key === "ArrowRight" ? 1 : -1;
                const next = TABS[(idx + delta + TABS.length) % TABS.length];
                setActiveId(next.id);
              }}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center sm:justify-start gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                isActive
                  ? "bg-[#8C3B2B] text-white"
                  : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <TabIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        id="scenario-tabpanel"
        role="tabpanel"
        aria-labelledby={`scenario-tab-${active.id}`}
        className="mt-6 rounded-2xl border border-[#E6DFD3] bg-white p-5 sm:p-8 shadow-editorial-sm"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-6 min-w-0">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8ECE9] text-[#8C3B2B]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-[#1C1917]">{active.title}</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
              {active.description}
            </p>
            <ul className="mt-4 space-y-2">
              {active.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2.5 text-sm text-[#1C1917]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-6 min-w-0">
            <ScenarioIllustration tabId={active.id} />
          </div>
        </div>
      </div>
    </section>
  );
}
