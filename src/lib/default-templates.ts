import type {
  WeddingProject,
  FamilyQuota,
  AdminStep,
  AlignmentTopic,
  ActivityActionType,
  ActivityModule,
} from "@/types";

export const cleanEmptyWedding: WeddingProject = {
  id: "w-main",
  title: "Pernikahan Kita",
  groomName: "",
  brideName: "",
  weddingDate: "",
  city: "",
  targetBudget: 0,
  currentSavings: 0,
  inviteCode: "",
  slug: "",
  venueName: "",
  venueAddress: "",
  maharDetails: "",
  waliNikah: "",
  penghulu: "",
  saksiNikah: "",
  isPartnerConnected: false,
  version: 0,
};

export const defaultFamilyQuota: FamilyQuota = {
  venueCapacity: 500,
  groomQuota: 125,
  brideQuota: 125,
  groomParentsQuota: 125,
  brideParentsQuota: 125,
  costPerPax: 85000,
};

export const officialAdminSteps: AdminStep[] = [
  {
    id: "step-1",
    stepNumber: 1,
    stageName: "Pengurusan di RT, RW & Kelurahan / Desa",
    agency: "Kelurahan Domisili Catin",
    estimatedDays: "1 - 3 Hari Kerja",
    cost: "Gratis (Bebas Biaya)",
    requirements: [
      { id: "r1", title: "Surat Pengantar RT & RW setempat", isDone: false },
      { id: "r2", title: "Formulir N1 (Surat Pengantar Nikah dari Kelurahan)", isDone: false },
      { id: "r3", title: "Formulir N2 (Permohonan Kehendak Nikah)", isDone: false },
      { id: "r4", title: "Formulir N4 (Surat Persetujuan Calon Mempelai)", isDone: false },
      { id: "r5", title: "Fotokopi KTP, Kartu Keluarga (KK), dan Akta Kelahiran", isDone: false },
    ],
  },
  {
    id: "step-2",
    stepNumber: 2,
    stageName: "Pemeriksaan Kesehatan Catin Puskesmas & Sertifikat Elsimil",
    agency: "Puskesmas Kecamatan & BKKBN",
    estimatedDays: "1 Hari",
    cost: "Gratis / Rp 20.000 (Lab Puskesmas)",
    requirements: [
      { id: "r6", title: "Pemeriksaan Fisik & Skrining Anemia (Hemoglobin)", isDone: false },
      { id: "r7", title: "Imunisasi Tetanus Toxoid (TT) bagi Calon Istri", isDone: false },
      { id: "r8", title: "Registrasi Aplikasi Elsimil BKKBN di smartphone", isDone: false },
      { id: "r9", title: "Unduh Sertifikat Layak Kawin Elsimil (Syarat Wajib)", isDone: false },
    ],
  },
  {
    id: "step-3",
    stepNumber: 3,
    stageName: "Pendaftaran KUA & SIMKAH Kemenag",
    agency: "Kantor Urusan Agama (KUA)",
    estimatedDays: "Maksimal H-10 Hari Kerja Sebelum Akad",
    cost: "Rp 0 (di KUA jam kerja) / Rp 600.000 (di Luar KUA)",
    requirements: [
      { id: "r10", title: "Daftar Online di portal simkah4.kemenag.go.id", isDone: false },
      { id: "r11", title: "Pas foto latar belakang biru (2x3 = 4 lbr, 4x6 = 2 lbr)", isDone: false, note: "Pria berjas, wanita berkerudung/busana sopan" },
      { id: "r12", title: "Surat Rekomendasi Nikah (Jika nikah di luar domisili)", isDone: false },
      { id: "r13", title: "Bayar Kode Billing PNBP Rp 600.000 via Bank (Bila luar kantor KUA)", isDone: false },
    ],
  },
  {
    id: "step-4",
    stepNumber: 4,
    stageName: "Bimbingan Perkawinan (Bimwin) & Penetapan Wali",
    agency: "KUA & Penghulu",
    estimatedDays: "2 Hari",
    cost: "Gratis",
    requirements: [
      { id: "r14", title: "Mengikuti Bimbingan Perkawinan (Bimwin) Pra-Nikah", isDone: false },
      { id: "r15", title: "Konfirmasi Kehadiran Wali Nikah Sah (Ayah Kandung / Wali Hakim)", isDone: false },
      { id: "r16", title: "Penetapan 2 Orang Saksi Akad Nikah yang Memenuhi Syarat", isDone: false },
    ],
  },
];

export const defaultAlignmentTopics: AlignmentTopic[] = [
  {
    id: "top-1",
    category: "LIVING",
    question: "Di mana rencana tempat tinggal kita setelah akad nikah?",
    groomAnswer: "",
    brideAnswer: "",
    isAgreed: false,
  },
  {
    id: "top-2",
    category: "FINANCIAL",
    question: "Bagaimana sistem pengelolaan rekening dan pos gaji bulanan?",
    groomAnswer: "",
    brideAnswer: "",
    isAgreed: false,
  },
  {
    id: "top-3",
    category: "FINANCIAL",
    question: "Apakah ada kewajiban cicilan berjalan atau komitmen finansial keluarga?",
    groomAnswer: "",
    brideAnswer: "",
    isAgreed: false,
  },
  {
    id: "top-4",
    category: "PARENTS",
    question: "Bagaimana batasan privasi dan campur tangan orang tua/mertua?",
    groomAnswer: "",
    brideAnswer: "",
    isAgreed: false,
  },
  {
    id: "top-5",
    category: "CAREER",
    question: "Bagaimana pembagian peran domestik dan kelanjutan karier bersama?",
    groomAnswer: "",
    brideAnswer: "",
    isAgreed: false,
  },
];

export function autoDetectTypeAndModule(action: string): {
  actionType: ActivityActionType;
  module: ActivityModule;
} {
  const lower = (action || "").toLowerCase();
  let actionType: ActivityActionType = "UPDATE";
  let detectedModule: ActivityModule = "WEDDING";

  if (lower.startsWith("masuk") || lower.includes("berhasil masuk") || lower.includes("login")) {
    actionType = "LOGIN";
  } else if (lower.startsWith("keluar") || lower.includes("logout")) {
    actionType = "LOGOUT";
  } else if (lower.startsWith("menambah") || lower.includes("menambahkan") || lower.includes("membuat")) {
    actionType = "CREATE";
  } else if (lower.startsWith("menghapus") || lower.includes("dihapus")) {
    actionType = "DELETE";
  } else if (
    lower.includes("bayar") ||
    lower.includes("termin") ||
    lower.includes("amplop") ||
    lower.includes("setoran")
  ) {
    actionType = "PAYMENT";
  } else if (
    lower.includes("selesai") ||
    lower.includes("menandai") ||
    lower.includes("sepakat") ||
    lower.includes("status") ||
    lower.includes("konfirmasi rsvp") ||
    lower.includes("terpenuhi")
  ) {
    actionType = "STATUS";
  } else if (lower.includes("klaim") || lower.includes("mengklaim")) {
    actionType = "CLAIM";
  } else if (lower.includes("mengosongkan") || lower.includes("mereset")) {
    actionType = "DELETE";
  }

  if (lower.includes("login") || lower.includes("logout") || lower.includes("sesi")) {
    detectedModule = "AUTH";
  } else if (lower.includes("profil") || lower.includes("avatar") || lower.includes("biodata")) {
    detectedModule = "PROFILE";
  } else if (lower.includes("pasangan") || lower.includes("workspace") || lower.includes("kode undangan")) {
    detectedModule = "WORKSPACE";
  } else if (
    lower.includes("tabungan masa depan") ||
    lower.includes("target tabungan") ||
    lower.includes("setoran tujuan") ||
    lower.includes("impian")
  ) {
    detectedModule = "LIFE_SAVINGS";
  } else if (lower.includes("tabungan") || lower.includes("setoran")) {
    detectedModule = "SAVINGS";
  } else if (lower.includes("pos anggaran") || lower.includes("budget") || lower.includes("anggaran")) {
    detectedModule = "BUDGET";
  } else if (lower.includes("tugas") || lower.includes("checklist")) {
    detectedModule = "CHECKLIST";
  } else if (lower.includes("seserahan") || lower.includes("kotak")) {
    detectedModule = "SESERAHAN";
  } else if (lower.includes("wishlist") || lower.includes("kado") || lower.includes("pasca-nikah")) {
    detectedModule = "POST_WEDDING";
  } else if (lower.includes("tamu") || lower.includes("rsvp") || lower.includes("amplop") || lower.includes("kuota")) {
    detectedModule = "GUESTS";
  } else if (lower.includes("rundown") || lower.includes("agenda")) {
    detectedModule = "RUNDOWN";
  } else if (lower.includes("vendor") || lower.includes("kontrak") || lower.includes("termin")) {
    detectedModule = "VENDORS";
  } else if (lower.includes("kua") || lower.includes("berkas") || lower.includes("syarat") || lower.includes("administrasi")) {
    detectedModule = "ADMINISTRATION";
  } else if (lower.includes("pranikah") || lower.includes("topik") || lower.includes("pandangan") || lower.includes("bicara")) {
    detectedModule = "ALIGNMENT";
  }

  return { actionType, module: detectedModule };
}
