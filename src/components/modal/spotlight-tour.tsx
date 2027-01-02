"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  ShieldCheck,
  X,
} from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { logger } from "@/lib/logger";
import { showToastSuccess } from "@/lib/swal";

interface TourStep {
  target: string;
  title: string;
  subtitle: string;
  description: string;
  previewTitle: string;
  previewNote: string;
  previewChips?: string[];
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const ROUTE_TOUR_STEPS: Record<string, TourStep[]> = {
  "/": [
    {
      target: "#tour-countdown",
      title: "Hitung Mundur Hari Pernikahan",
      subtitle: "Ringkasan Tanggal & Identitas Mempelai",
      description:
        "Kartu ini menghitung mundur hari, jam, menit, dan detik menuju akad nikah Anda secara otomatis setelah nama mempelai dan tanggal acara diatur di menu Akun & Pasangan.",
      previewTitle: "Ringkasan Data",
      previewNote: "Menampilkan nama pasangan, kota acara, serta sisa hari secara presisi.",
      previewChips: ["H-75", "Sinkron Tanggal"],
    },
    {
      target: "#tour-duo",
      title: "Ruang Pasangan Tersinkron",
      subtitle: "Rencanakan Berdua di Setiap Perangkat",
      description:
        "Bagikan kode undangan unik kepada pasangan agar kalian dapat mengelola anggaran, checklist KUA, seserahan, dan daftar tamu dalam satu ruang kerja yang sama.",
      previewTitle: "Status Kolaborasi",
      previewNote: "Terhubung dan tersinkron dua arah dengan pencegahan bentrok versi.",
      previewChips: ["Terhubung & Tersinkron", "Tanpa Berbagi Sandi"],
    },
    {
      target: "#tour-savings",
      title: "Ringkasan Tabungan Pernikahan",
      subtitle: "Transparansi Kontribusi Bersama",
      description:
        "Catat setiap setoran tabungan dari calon suami, calon istri, maupun dukungan keluarga. Persentase pencapaian dan sisa dana menuju target dihitung otomatis.",
      previewTitle: "Porsi Tabungan",
      previewNote: "Menampilkan perbandingan dana terkumpul terhadap target anggaran.",
      previewChips: ["Calon Suami", "Calon Istri", "Hibah Keluarga"],
    },
    {
      target: "#tour-guard",
      title: "Proteksi Rasio Keuangan 70/30",
      subtitle: "Jaga Cadangan Dana Pasca-Nikah",
      description:
        "HajatKita membantu membatasi alokasi resepsi maksimal 70% dari dana agar minimal 30% tetap aman untuk kebutuhan rumah tangga dan dana darurat setelah menikah.",
      previewTitle: "Batas Aman",
      previewNote: "Maksimal 70% biaya acara dan minimal 30% cadangan pasca-nikah.",
      previewChips: ["Maks. 70% Acara", "Min. 30% Cadangan"],
    },
    {
      target: "#tour-quickstats",
      title: "Empat Modul Utama Persiapan",
      subtitle: "Akses Cepat Progres Harian",
      description:
        "Pantau ringkasan Tabungan Masa Depan, Seserahan, Barang Pasca-Nikah, serta Tamu & Buku Amplop langsung dari satu baris ringkasan.",
      previewTitle: "Modul Terhubung",
      previewNote: "Klik kartu mana saja untuk langsung membuka rincian modulnya.",
      previewChips: ["Tabungan Masa Depan", "Seserahan", "Pasca-Nikah", "Tamu"],
    },
    {
      target: "#tour-checklist",
      title: "Checklist Prioritas & Aktivitas",
      subtitle: "Tugas Terdekat & Jejak Pembaruan",
      description:
        "Tandai tugas terdekat yang sudah selesai dan pantau perubahan terakhir yang dilakukan oleh Anda maupun pasangan.",
      previewTitle: "Pemantauan Cepat",
      previewNote: "Setiap perubahan tercatat otomatis di halaman Riwayat Aktivitas.",
    },
  ],
  "/budget": [
    {
      target: "#tour-budget-summary",
      title: "Ringkasan Anggaran Pernikahan",
      subtitle: "Target, Alokasi, dan Realisasi",
      description:
        "Pantau perbandingan antara target anggaran, total dana yang dialokasikan ke tiap pos, dan jumlah yang sudah dibayarkan agar pengeluaran tetap terkendali.",
      previewTitle: "Kontrol Arus Kas",
      previewNote: "Menandai otomatis apabila alokasi melebihi target yang ditentukan.",
    },
    {
      target: "#tour-budget-table",
      title: "Daftar Pos Anggaran & Status Bayar",
      subtitle: "Lacak DP, Cicilan, hingga Lunas",
      description:
        "Tambahkan pos kebutuhan seperti gedung, katering, dekorasi, dan dokumentasi beserta status pembayarannya.",
      previewTitle: "Status Pembayaran",
      previewNote: "Ubah status kapan saja dari Belum Bayar, DP, hingga Lunas.",
    },
  ],
  "/savings": [
    {
      target: "main",
      title: "Tabungan Masa Depan & Simulasi",
      subtitle: "Rencana Finansial Setelah Menikah",
      description:
        "Kelola target jangka panjang seperti DP KPR, kendaraan, dana pendidikan, porsi haji, dan dana darurat lengkap dengan 4 kalkulator simulasi keluarga.",
      previewTitle: "Empat Kalkulator Keluarga",
      previewNote: "Hasil simulasi dapat langsung disimpan menjadi target tabungan bersama.",
      previewChips: ["KPR Rumah", "Pendidikan", "Porsi Haji", "Dana Darurat"],
    },
  ],
  "/timeline": [
    {
      target: "#tour-timeline-progress",
      title: "Peta Persiapan Menuju Hari H",
      subtitle: "Checklist Berjenjang H-12 hingga H-1",
      description:
        "Urutkan seluruh tugas persiapan berdasarkan rentang bulan agar tidak ada kebutuhan penting yang dikerjakan mendadak.",
      previewTitle: "Rentang Persiapan",
      previewNote: "Filter tugas berdasarkan fase bulan atau status penyelesaian.",
    },
    {
      target: "#tour-timeline-list",
      title: "Daftar Tugas & Penanggung Jawab",
      subtitle: "Pembagian Peran Calon Suami & Istri",
      description:
        "Tentukan penanggung jawab setiap tugas agar koordinasi berdua lebih jelas dan tidak saling menunggu.",
      previewTitle: "Pembagian Tugas",
      previewNote: "Centang tugas yang selesai untuk memperbarui progres secara instan.",
    },
  ],
  "/rundown": [
    {
      target: "#tour-rundown-actions",
      title: "Alur Acara & Cetak A4",
      subtitle: "Siap Dibagikan ke WO & Panitia",
      description:
        "Susun jadwal rinci dari persiapan pagi, akad nikah, hingga resepsi. Halaman ini dapat dicetak rapi ke kertas A4 atau dibagikan via WhatsApp.",
      previewTitle: "Mode Cetak A4",
      previewNote: "Navigasi dan tombol otomatis disembunyikan saat halaman dicetak.",
    },
    {
      target: "#tour-rundown-list",
      title: "Susunan Sesi & PIC",
      subtitle: "Jam, Lokasi, dan Penanggung Jawab",
      description:
        "Catat waktu mulai, durasi, penanggung jawab sesi, serta catatan teknis untuk MC dan tim dokumentasi.",
      previewTitle: "Koordinasi Hari H",
      previewNote: "Susunan acara otomatis tersortir berdasarkan waktu mulai.",
    },
  ],
  "/guests": [
    {
      target: "#tour-guests-tabs",
      title: "Daftar Tamu, Kuota & Buku Amplop",
      subtitle: "Tiga Tampilan dalam Satu Modul",
      description:
        "Beralih antara pengelolaan tamu undangan, simulasi kuota 4 pilar keluarga, dan pencatatan amplop atau kado hari H.",
      previewTitle: "Tiga Tab Terpadu",
      previewNote: "Data RSVP dari tautan undangan publik masuk otomatis ke daftar tamu.",
      previewChips: ["Daftar Tamu", "Kuota Keluarga", "Buku Amplop"],
    },
    {
      target: "#tour-guests-list",
      title: "Kirim Undangan & Pantau Kehadiran",
      subtitle: "Tautan Personal & Filter Cepat",
      description:
        "Cari tamu, saring berdasarkan status RSVP atau pihak pengundang, serta kirim pesan undangan langsung ke WhatsApp.",
      previewTitle: "Status RSVP",
      previewNote: "Membedakan tamu terkonfirmasi hadir, berhalangan, dan belum merespons.",
    },
  ],
  "/moments": [
    {
      target: "main",
      title: "Momen Tamu & Standee QR Kamera",
      subtitle: "Album Foto & Video Langsung ke Google Drive",
      description:
        "Hubungkan folder Google Drive acara sekali saja, lalu unduh atau cetak Standee QR untuk meja resepsi. Tamu cukup memindai QR tanpa instal aplikasi (maks. 100 foto & 15 video per tamu).",
      previewTitle: "Alur Hari H",
      previewNote: "Pratinjau dan penghapusan media hanya dapat diakses oleh pengelola acara.",
      previewChips: ["Standee PNG & Cetak", "Filter Film", "Sinkron Google Drive"],
    },
  ],
  "/ceremony": [
    {
      target: "#tour-ceremony-details",
      title: "Detail Akad Nikah & Resepsi",
      subtitle: "Wali, Penghulu, Saksi, dan Mahar",
      description:
        "Simpan informasi sakral acara seperti nama wali nikah, penghulu, saksi, alamat lokasi, serta rincian mahar di satu halaman rujukan.",
      previewTitle: "Data Inti Acara",
      previewNote: "Informasi lokasi dan tanggal ikut tampil di undangan digital publik.",
    },
    {
      target: "#tour-ceremony-catering",
      title: "Kalkulator Porsi Katering",
      subtitle: "Estimasi Prasmanan & Gubukan",
      description:
        "Hitung estimasi porsi prasmanan (100% dari total tamu hadir) dan porsi gubukan (400% dibagi rata atau sesuai rasio 3 menu pilihan Anda).",
      previewTitle: "Perhitungan Otomatis",
      previewNote: "Sesuaikan persentase gubukan dan jumlah tamu untuk melihat kebutuhan porsi.",
    },
  ],
  "/seserahan": [
    {
      target: "#tour-seserahan-summary",
      title: "Ringkasan Katalog Seserahan",
      subtitle: "Status Pembelian & Estimasi Biaya",
      description:
        "Pantau jumlah item seserahan yang sudah dibeli, total estimasi anggaran, serta daftar kotak hantaran yang perlu dihias.",
      previewTitle: "Katalog Terstruktur",
      previewNote: "Saring item berdasarkan kategori atau status pembelian.",
    },
    {
      target: "#tour-seserahan-list",
      title: "Daftar Item & Tautan Pembelian",
      subtitle: "Simpan Merek, Harga, dan Referensi Toko",
      description:
        "Catat nama barang, merek, estimasi harga, dan tautan toko agar pasangan dapat membeli barang yang tepat.",
      previewTitle: "Tautan Aman",
      previewNote: "Setiap tautan toko diverifikasi hanya menerima protokol http atau https.",
    },
  ],
  "/post-wedding": [
    {
      target: "#tour-postwedding-summary",
      title: "Kebutuhan Rumah & Daftar Kado Publik",
      subtitle: "Wishlist Rumah Tangga Setelah Menikah",
      description:
        "Kelompokkan kebutuhan rumah tangga berdasarkan skala Wajib Ada, Pelengkap, atau Impian, lalu buka item tertentu sebagai daftar kado bagi kerabat.",
      previewTitle: "Pencegahan Kado Ganda",
      previewNote: "Kado yang sudah diklaim tamu di tautan registry otomatis terkunci.",
    },
  ],
  "/vendors": [
    {
      target: "#tour-vendors-guard",
      title: "Aturan Pembayaran Termin Aman",
      subtitle: "Prinsip Pembayaran Bertahap Vendor",
      description:
        "Hindari pelunasan penuh di awal. Catat pembayaran per tahap (DP, termin persiapan, hingga pelunasan hari H) beserta bukti kontak vendor.",
      previewTitle: "Tahap Termin",
      previewNote: "Tandai tiap tahap pembayaran untuk memantau kewajiban yang tersisa.",
    },
    {
      target: "#tour-vendors-list",
      title: "Daftar Vendor & Progres Termin",
      subtitle: "Kontak, Nilai Kontrak, dan Jatuh Tempo",
      description:
        "Kelola seluruh vendor acara dalam satu daftar lengkap dengan status tiap tahapan pembayaran.",
      previewTitle: "Kontrol Kontrak",
      previewNote: "Setiap pembaruan status termin dicatat ke riwayat aktivitas.",
    },
  ],
  "/administration": [
    {
      target: "#tour-admin-portals",
      title: "Portal Resmi Kemenag & BKKBN",
      subtitle: "Akses SIMKAH 4.0 & Elsimil",
      description:
        "Tautan resmi ke pendaftaran nikah SIMKAH Kemenag RI dan aplikasi Elsimil BKKBN untuk persiapan sertifikat layak nikah.",
      previewTitle: "Layanan Resmi",
      previewNote: "Gunakan portal pemerintah resmi untuk pendaftaran dan biaya PNBP.",
    },
    {
      target: "#tour-admin-steps",
      title: "Empat Tahap Administrasi KUA",
      subtitle: "Checklist Berkas N1–N4 hingga KUA",
      description:
        "Ikuti checklist persyaratan dari tingkat RT/Kelurahan, Puskesmas, hingga pendaftaran KUA agar berkas lengkap sejak awal.",
      previewTitle: "Kelengkapan Berkas",
      previewNote: "Centang setiap dokumen yang sudah diurus untuk memantau sisa syarat.",
    },
  ],
  "/alignment": [
    {
      target: "#tour-alignment-summary",
      title: "Pojok Bicara Pranikah",
      subtitle: "Keselarasan Visi Berdua",
      description:
        "Bahas topik penting sebelum menikah mulai dari finansial, tempat tinggal, hubungan orang tua, hingga karier dan peran rumah tangga.",
      previewTitle: "Diskusi Terarah",
      previewNote: "Setiap pihak menulis pandangannya masing-masing sebelum menandai sepakat.",
    },
    {
      target: "#tour-alignment-cards",
      title: "Kartu Jawaban Berpasangan",
      subtitle: "Bandingkan Perspektif & Tandai Sepakat",
      description:
        "Calon suami dan calon istri mengisi jawaban secara terpisah, lalu berdiskusi hingga mencapai kesepakatan bersama.",
      previewTitle: "Sinkron Dua Pihak",
      previewNote: "Jawaban pasangan muncul otomatis saat akun terhubung.",
    },
  ],
  "/activity": [
    {
      target: "main",
      title: "Riwayat Aktivitas & Ekspor CSV",
      subtitle: "Jejak Pembaruan Ruang Pasangan",
      description:
        "Lihat setiap perubahan anggaran, tamu, RSVP publik, dan klaim kado lengkap dengan waktu dan pelakunya. Anda dapat menyalin ringkasan atau mengunduh laporan CSV.",
      previewTitle: "Transparansi Data",
      previewNote: "Saring riwayat berdasarkan modul, tipe aksi, atau kata kunci.",
    },
  ],
  "/account": [
    {
      target: "#tour-account-profile",
      title: "Identitas Mempelai & Tautan Publik",
      subtitle: "Nama, Tanggal, Kota, dan Slug Undangan",
      description:
        "Atur nama kedua mempelai, tanggal pernikahan, lokasi acara, target anggaran, serta slug unik untuk tautan undangan digital dan daftar kado.",
      previewTitle: "Pusat Profil Acara",
      previewNote: "Perubahan profil otomatis menyinkronkan hitung mundur dan halaman publik.",
    },
    {
      target: "#tour-account-pair",
      title: "Kolaborasi Ruang Pasangan",
      subtitle: "Sinkronisasi Dua Arah dengan Kode Undangan",
      description:
        "Bagikan kode undangan atau tautan gabung kepada pasangan. Jika kedua akun sama-sama sudah berisi data, Anda dapat memilih mode penggabungan sebelum terhubung.",
      previewTitle: "Privasi Terjaga",
      previewNote: "Riwayat ruang kerja sebelumnya selalu terpisah dan tidak pernah tercampur.",
    },
    {
      target: "#tour-account-data",
      title: "Penyimpanan Cloud & Pengaturan Ulang",
      subtitle: "Sinkron Otomatis di Server",
      description:
        "Seluruh rencana Anda tersimpan otomatis di server cloud saat masuk dengan Google. Gunakan tombol kosongkan data hanya jika ingin memulai ulang seluruh rencana.",
      previewTitle: "Keamanan Penyimpanan",
      previewNote: "Dilindungi autentikasi Google dan kontrol versi untuk mencegah data tertimpa.",
    },
  ],
};

export function SpotlightTour() {
  const pathname = usePathname();
  const tourTitleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const { isTourOpen, setIsTourOpen } = useWedding();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  const cleanPath = (pathname || "").replace(/\/$/, "") || "/";
  const steps = ROUTE_TOUR_STEPS[cleanPath] || ROUTE_TOUR_STEPS["/"];
  const step = steps[currentStepIndex] || steps[0];

  useEffect(() => {
    setCurrentStepIndex(0);
  }, [pathname, isTourOpen]);

  useEffect(() => {
    if (!isTourOpen || !step) return;

    const measureTarget = () => {
      const el = document.querySelector(step.target);
      setTargetRect(el ? el.getBoundingClientRect() : null);
    };

    const el = document.querySelector(step.target);
    let settleTimer: number | null = null;
    if (el) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "";
      el.scrollIntoView({ behavior: "auto", block: "start" });
      window.scrollBy({ top: -76, behavior: "auto" });
      document.body.style.overflow = prevOverflow;
      measureTarget();
      settleTimer = window.setTimeout(measureTarget, 120);
    } else {
      setTargetRect(null);
    }

    let rafId: number | null = null;
    const handleScrollResize = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(measureTarget);
    };
    window.addEventListener("resize", handleScrollResize);
    window.addEventListener("scroll", handleScrollResize, { passive: true });
    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleScrollResize);
      window.removeEventListener("scroll", handleScrollResize);
    };
  }, [isTourOpen, currentStepIndex, step]);

  useEffect(() => {
    if (!isTourOpen || !step) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      firstFocusable?.focus();
    }, 0);

    const persistSeen = () => {
      try {
        localStorage.setItem(`HAJAT_TOUR_SEEN_${pathname}`, "true");
        localStorage.setItem(`HAJAT_SPOTLIGHT_TOUR_${pathname}`, "true");
      } catch (e) {
        logger.warn("Could not persist tour completion state", e);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsTourOpen(false);
        setCurrentStepIndex(0);
        persistSeen();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        if (currentStepIndex < steps.length - 1) {
          setCurrentStepIndex((prev) => prev + 1);
        } else {
          setIsTourOpen(false);
          setCurrentStepIndex(0);
          persistSeen();
          showToastSuccess("Panduan selesai. Selamat merencanakan pernikahan.");
        }
        return;
      }
      if (event.key === "ArrowLeft" && currentStepIndex > 0) {
        event.preventDefault();
        setCurrentStepIndex((prev) => prev - 1);
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isTourOpen, step, currentStepIndex, steps.length, pathname, setIsTourOpen]);

  if (!isTourOpen || !step) return null;

  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === steps.length - 1;

  const persistSeen = () => {
    try {
      localStorage.setItem(`HAJAT_TOUR_SEEN_${pathname}`, "true");
      localStorage.setItem(`HAJAT_SPOTLIGHT_TOUR_${pathname}`, "true");
    } catch (e) {
      logger.warn("Could not persist tour state", e);
    }
  };

  const handleNext = () => {
    if (!isLast) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handlePrev = () => {
    if (!isFirst) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleFinish = () => {
    setIsTourOpen(false);
    setCurrentStepIndex(0);
    persistSeen();
    showToastSuccess("Panduan selesai. Selamat merencanakan pernikahan.");
  };

  const handleSkip = () => {
    setIsTourOpen(false);
    setCurrentStepIndex(0);
    persistSeen();
  };

  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 800;
  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1280;
  const spaceAboveTarget = targetRect ? targetRect.top : 0;
  const spaceBelowTarget = targetRect ? Math.max(0, viewportHeight - targetRect.bottom) : viewportHeight;
  const placePopoverAtTop = targetRect ? spaceAboveTarget > spaceBelowTarget : false;
  const safeWidth = targetRect ? Math.min(targetRect.width + 16, Math.max(0, viewportWidth - 16)) : 0;
  const safeLeft = targetRect ? Math.max(8, Math.min(targetRect.left - 8, Math.max(8, viewportWidth - safeWidth - 8))) : 0;
  const safeTop = targetRect ? Math.max(0, targetRect.top - 8) : 0;
  const safeHeight = targetRect ? targetRect.height + 16 : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden pointer-events-auto no-print">
      <svg className="fixed inset-0 w-full h-full pointer-events-none z-50" aria-hidden="true">
        <defs>
          <mask id="spotlight-tour-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect ? (
              <rect
                x={safeLeft}
                y={safeTop}
                width={safeWidth}
                height={safeHeight}
                rx="20"
                ry="20"
                fill="black"
              />
            ) : null}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(28, 25, 23, 0.65)"
          mask="url(#spotlight-tour-mask)"
        />
      </svg>

      {targetRect ? (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-2xl transition-opacity duration-200 z-50 ring-4 ring-[#C29B52] ring-offset-2 ring-offset-transparent shadow-editorial-lg border-2 border-[#E8CF9A]"
          style={{
            top: safeTop,
            left: safeLeft,
            width: safeWidth,
            height: safeHeight,
          }}
        />
      ) : null}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tourTitleId}
        className={`fixed z-50 max-w-lg w-[calc(100%-1.5rem)] sm:w-full mx-auto pointer-events-auto ${
          placePopoverAtTop
            ? "top-4 sm:top-6 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2"
            : "bottom-24 md:bottom-6 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2"
        }`}
      >
        <div className="bg-[#FFFFFF] rounded-2xl shadow-editorial-lg border border-[#E6DFD3] overflow-hidden flex flex-col max-h-[82dvh]">
          <div className="p-4 sm:p-5 pb-3 border-b border-[#E6DFD3] flex items-center justify-between gap-2 bg-[#FAF8F5]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#FBF5E8] flex items-center justify-center text-[#855F22] font-bold text-xs shrink-0 tabular-nums">
                {currentStepIndex + 1}
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#855F22] block truncate tabular-nums">
                  Panduan • Langkah {currentStepIndex + 1} dari {steps.length}
                </span>
                <h3
                  id={tourTitleId}
                  className="text-sm sm:text-base font-bold text-[#1C1917] leading-tight truncate"
                >
                  {step.title}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSkip}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE8] transition-colors shrink-0"
              title="Lewati Panduan"
              aria-label="Lewati Panduan"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
            <p className="text-xs font-semibold text-[#8C3B2B]">{step.subtitle}</p>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">{step.description}</p>

            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-semibold text-[#57534E] flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-[#855F22]" aria-hidden="true" />
                {step.previewTitle}
              </span>
              <div className="p-3.5 bg-[#FAF8F5] rounded-xl text-xs text-[#57534E] space-y-2">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed text-[#1C1917]">{step.previewNote}</p>
                </div>
                {step.previewChips && step.previewChips.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {step.previewChips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#57534E]"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="p-3.5 sm:p-4 border-t border-[#E6DFD3] bg-[#FAF8F5] flex items-center justify-between gap-2 pb-safe sm:pb-4">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
              {steps.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentStepIndex(idx)}
                  className="inline-flex h-10 min-w-[28px] items-center justify-center shrink-0"
                  aria-label={`Ke langkah ${idx + 1}`}
                  aria-current={idx === currentStepIndex ? "step" : undefined}
                >
                  <span
                    className={`h-2.5 rounded-full transition-colors ${
                      idx === currentStepIndex
                        ? "w-6 bg-[#8C3B2B]"
                        : "w-2.5 bg-[#D5CBB8] hover:bg-[#855F22]"
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isFirst ? (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex min-h-[44px] items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sebelumnya</span>
                </button>
              ) : null}

              {isLast ? (
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
                >
                  <span>Selesai</span>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
                >
                  <span>Lanjut</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
