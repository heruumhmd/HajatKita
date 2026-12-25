"use client";

import React, { useState } from "react";
import { CheckCircle2, CheckSquare, HeartHandshake, Users, Wallet } from "lucide-react";

const TABS = [
  {
    id: "finance",
    label: "Tabungan & Anggaran",
    icon: Wallet,
    title: "Setiap rupiah rencana terpantau rapi",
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
        className="mt-8 grid grid-cols-2 sm:flex sm:flex-wrap gap-2 border-b border-[#E6DFD3] pb-3"
      >
        {TABS.map((tab) => {
          const TabIcon = tab.icon;
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(tab.id)}
              className={`inline-flex min-h-[44px] items-center justify-center sm:justify-start gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                isActive
                  ? "bg-[#8C3B2B] text-white"
                  : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <TabIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        className="mt-6 rounded-2xl border border-[#E6DFD3] bg-white p-5 sm:p-8 shadow-editorial-sm"
      >
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F8ECE9] text-[#8C3B2B]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]">{active.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E] max-w-2xl">
              {active.description}
            </p>
            <ul className="mt-5 space-y-2.5">
              {active.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2.5 text-sm text-[#1C1917]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
