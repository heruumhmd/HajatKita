export interface CuteCard {
  id: string;
  name: string;
  roleLabel: string;
  gender: "GROOM" | "BRIDE" | "BOTH";
  personality: string;
  quote: string;
  motif:
    | "kawung"
    | "parang"
    | "melati"
    | "siger"
    | "janur"
    | "diamond"
    | "arch"
    | "lotus"
    | "star"
    | "crescent"
    | "compass"
    | "crown";
  monogram: string;
  theme: {
    bgClass: string;
    border: string;
    accent: string;
    badgeBg: string;
    badgeText: string;
    accentHex: string;
  };
}

export const CUTE_CARDS: CuteCard[] = [
  {
    id: "soga-kawung",
    name: "Soga Kawung",
    roleLabel: "Calon Suami",
    gender: "GROOM",
    personality: "Teguh & Penuh Kesetiaan",
    quote: "Melangkah dengan tenang, menjaga amanah rumah tangga.",
    motif: "kawung",
    monogram: "SK",
    theme: {
      bgClass: "bg-stone-100",
      border: "border-stone-300",
      accent: "text-stone-800",
      badgeBg: "bg-stone-800",
      badgeText: "text-white",
      accentHex: "#8C3B2B",
    },
  },
  {
    id: "indigo-parang",
    name: "Indigo Parang",
    roleLabel: "Calon Suami",
    gender: "GROOM",
    personality: "Terencana & Bijaksana",
    quote: "Menyiapkan masa depan dengan perhitungan yang matang.",
    motif: "parang",
    monogram: "IP",
    theme: {
      bgClass: "bg-slate-100",
      border: "border-slate-300",
      accent: "text-slate-900",
      badgeBg: "bg-slate-800",
      badgeText: "text-white",
      accentHex: "#1E3A5F",
    },
  },
  {
    id: "champagne-melati",
    name: "Champagne Melati",
    roleLabel: "Calon Istri",
    gender: "BRIDE",
    personality: "Anggun & Menenangkan",
    quote: "Kesederhanaan yang hangat selalu menjadi rumah terbaik.",
    motif: "melati",
    monogram: "CM",
    theme: {
      bgClass: "bg-amber-50",
      border: "border-amber-300",
      accent: "text-amber-900",
      badgeBg: "bg-amber-800",
      badgeText: "text-white",
      accentHex: "#855F22",
    },
  },
  {
    id: "terracotta-siger",
    name: "Terakota Siger",
    roleLabel: "Calon Istri",
    gender: "BRIDE",
    personality: "Hangat & Penuh Perhatian",
    quote: "Merawat setiap detail hari bahagia dengan sepenuh hati.",
    motif: "siger",
    monogram: "TS",
    theme: {
      bgClass: "bg-rose-50",
      border: "border-rose-300",
      accent: "text-rose-900",
      badgeBg: "bg-rose-800",
      badgeText: "text-white",
      accentHex: "#8C3B2B",
    },
  },
  {
    id: "sage-janur",
    name: "Sage Janur",
    roleLabel: "Keduanya",
    gender: "BOTH",
    personality: "Seimbang & Bersahaja",
    quote: "Tumbuh bersama dalam harmoni dan saling menguatkan.",
    motif: "janur",
    monogram: "SJ",
    theme: {
      bgClass: "bg-emerald-50",
      border: "border-emerald-300",
      accent: "text-emerald-900",
      badgeBg: "bg-emerald-800",
      badgeText: "text-white",
      accentHex: "#166534",
    },
  },
  {
    id: "walnut-arch",
    name: "Cendana Pendopo",
    roleLabel: "Calon Suami",
    gender: "GROOM",
    personality: "Pengayom & Sabar",
    quote: "Membangun tempat pulang yang teduh bagi keluarga.",
    motif: "arch",
    monogram: "CP",
    theme: {
      bgClass: "bg-orange-50",
      border: "border-orange-300",
      accent: "text-orange-900",
      badgeBg: "bg-orange-800",
      badgeText: "text-white",
      accentHex: "#9A3412",
    },
  },
  {
    id: "ivory-lotus",
    name: "Gading Teratai",
    roleLabel: "Calon Istri",
    gender: "BRIDE",
    personality: "Lembut & Tekun",
    quote: "Setiap langkah kecil menuju akad layak dirayakan dengan syukur.",
    motif: "lotus",
    monogram: "GT",
    theme: {
      bgClass: "bg-stone-50",
      border: "border-stone-300",
      accent: "text-stone-900",
      badgeBg: "bg-stone-700",
      badgeText: "text-white",
      accentHex: "#57534E",
    },
  },
  {
    id: "slate-compass",
    name: "Sabak Arah",
    roleLabel: "Calon Suami",
    gender: "GROOM",
    personality: "Fokus & Konsisten",
    quote: "Arah yang jelas membuat perjalanan terasa ringan.",
    motif: "compass",
    monogram: "SA",
    theme: {
      bgClass: "bg-slate-50",
      border: "border-slate-300",
      accent: "text-slate-800",
      badgeBg: "bg-slate-700",
      badgeText: "text-white",
      accentHex: "#334155",
    },
  },
  {
    id: "ochre-diamond",
    name: "Kunir Wajik",
    roleLabel: "Keduanya",
    gender: "BOTH",
    personality: "Ceria & Terbuka",
    quote: "Saling mendengar adalah kunci pernikahan yang lapang.",
    motif: "diamond",
    monogram: "KW",
    theme: {
      bgClass: "bg-yellow-50",
      border: "border-yellow-300",
      accent: "text-yellow-900",
      badgeBg: "bg-yellow-800",
      badgeText: "text-white",
      accentHex: "#854D0E",
    },
  },
  {
    id: "teal-crescent",
    name: "Tirtamaya Bulan",
    roleLabel: "Calon Istri",
    gender: "BRIDE",
    personality: "Tenang & Penyayang",
    quote: "Menyambut babak baru dengan hati yang bersih dan mantap.",
    motif: "crescent",
    monogram: "TB",
    theme: {
      bgClass: "bg-teal-50",
      border: "border-teal-300",
      accent: "text-teal-900",
      badgeBg: "bg-teal-800",
      badgeText: "text-white",
      accentHex: "#115E59",
    },
  },
  {
    id: "charcoal-crown",
    name: "Mahkota Arang",
    roleLabel: "Keduanya",
    gender: "BOTH",
    personality: "Elegan & Tegas",
    quote: "Kualitas dan kejelasan selalu lebih bermakna dari kemewahan.",
    motif: "crown",
    monogram: "MA",
    theme: {
      bgClass: "bg-zinc-100",
      border: "border-zinc-300",
      accent: "text-zinc-900",
      badgeBg: "bg-zinc-800",
      badgeText: "text-white",
      accentHex: "#27272A",
    },
  },
  {
    id: "champagne-star",
    name: "Bintang Pelaminan",
    roleLabel: "Calon Istri",
    gender: "BRIDE",
    personality: "Optimis & Terorganisir",
    quote: "Menata rencana hari ini agar esok terasa lapang.",
    motif: "star",
    monogram: "BP",
    theme: {
      bgClass: "bg-amber-50",
      border: "border-amber-200",
      accent: "text-amber-900",
      badgeBg: "bg-amber-700",
      badgeText: "text-white",
      accentHex: "#92400E",
    },
  },
];

export const LEGACY_AVATAR_ALIAS_MAP: Record<string, string> = {
  "cat-prince": "soga-kawung",
  "bear-groom": "walnut-arch",
  "bear-hero": "walnut-arch",
  "penguin-groom": "indigo-parang",
  "fox-groom": "slate-compass",
  "fox-clever": "slate-compass",
  "panda-groom": "sage-janur",
  "lion-groom": "charcoal-crown",
  "wolf-groom": "slate-compass",
  "dog-groom": "soga-kawung",
  "owl-groom": "indigo-parang",
  "koala-groom": "sage-janur",
  "deer-groom": "walnut-arch",
  "deer-gentle": "walnut-arch",
  "duck-groom": "ochre-diamond",
  "tiger-groom": "charcoal-crown",
  "cat-princess": "terracotta-siger",
  "bunny-princess": "ivory-lotus",
  "bunny-bride": "ivory-lotus",
  "rabbit-bride": "ivory-lotus",
  "rabbit-sweet": "ivory-lotus",
  "duck-bride": "champagne-melati",
  "butterfly-bride": "champagne-star",
  "swan-bride": "teal-crescent",
  "fox-bride": "terracotta-siger",
  "panda-bride": "sage-janur",
  "deer-bride": "ivory-lotus",
  "dove-bride": "teal-crescent",
  "bee-bride": "ochre-diamond",
  "flower-bride": "champagne-melati",
  "star-bride": "champagne-star",
  "moon-bride": "teal-crescent",
};

export function resolveAvatarCardId(id?: string | null): string {
  if (!id) return CUTE_CARDS[0].id;
  const normalized = id.trim().toLowerCase();
  if (CUTE_CARDS.some((card) => card.id === normalized)) {
    return normalized;
  }
  return LEGACY_AVATAR_ALIAS_MAP[normalized] ?? CUTE_CARDS[0].id;
}

export function getCuteCard(id?: string | null): CuteCard {
  const resolvedId = resolveAvatarCardId(id);
  return CUTE_CARDS.find((card) => card.id === resolvedId) ?? CUTE_CARDS[0];
}

export function getCuteCardById(id?: string | null): CuteCard {
  return getCuteCard(id);
}

export function getDefaultCuteCardForRole(role?: string | null): CuteCard {
  const upper = (role || "").toUpperCase();
  if (upper === "BRIDE") {
    return CUTE_CARDS.find((card) => card.id === "champagne-melati") ?? CUTE_CARDS[2];
  }
  return CUTE_CARDS.find((card) => card.id === "soga-kawung") ?? CUTE_CARDS[0];
}
