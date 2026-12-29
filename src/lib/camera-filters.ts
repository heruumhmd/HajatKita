import { ALLOWED_CAMERA_FILTER_IDS } from "@/lib/moments-constants";

export type CameraFilterId = (typeof ALLOWED_CAMERA_FILTER_IDS)[number];

export interface CameraFilterUniforms {
  exposure: number; // -0.5 to 0.5
  contrast: number; // 0.6 to 1.6
  saturation: number; // 0.0 to 1.8
  temperature: number; // -0.4 to 0.4 (+ warm, - cool)
  tint: number; // -0.3 to 0.3 (+ magenta, - green)
  shadowTint: [number, number, number];
  highlightTint: [number, number, number];
  grain: number; // 0.0 to 0.25
  vignette: number; // 0.0 to 0.85
  halation: number; // 0.0 to 0.45
  monochrome: number; // 0.0 or 1.0
  fade: number; // 0.0 to 0.22 (lifted blacks)
}

export interface CameraFilterPreset {
  id: CameraFilterId;
  label: string;
  tagline: string;
  swatchColor: string;
  cssFilterFallback: string;
  uniforms: CameraFilterUniforms;
}

export const CAMERA_FILTERS: readonly CameraFilterPreset[] = [
  {
    id: "asli",
    label: "Asli",
    tagline: "Natural tanpa grading",
    swatchColor: "#E6DFD3",
    cssFilterFallback: "none",
    uniforms: {
      exposure: 0,
      contrast: 1.0,
      saturation: 1.0,
      temperature: 0,
      tint: 0,
      shadowTint: [0, 0, 0],
      highlightTint: [0, 0, 0],
      grain: 0,
      vignette: 0,
      halation: 0,
      monochrome: 0,
      fade: 0,
    },
  },
  {
    id: "portra400",
    label: "Portra 400",
    tagline: "Kulit lembut & hangat",
    swatchColor: "#E8C3A5",
    cssFilterFallback: "contrast(1.04) saturate(0.95) sepia(0.14) brightness(1.04)",
    uniforms: {
      exposure: 0.05,
      contrast: 1.05,
      saturation: 0.94,
      temperature: 0.14,
      tint: 0.04,
      shadowTint: [0.02, 0.015, 0.025],
      highlightTint: [0.05, 0.03, -0.02],
      grain: 0.055,
      vignette: 0.18,
      halation: 0.08,
      monochrome: 0,
      fade: 0.045,
    },
  },
  {
    id: "nusantara",
    label: "Nusantara Emas",
    tagline: "Keemasan & terracotta",
    swatchColor: "#C29B52",
    cssFilterFallback: "contrast(1.08) saturate(1.12) sepia(0.24) brightness(1.02)",
    uniforms: {
      exposure: 0.03,
      contrast: 1.1,
      saturation: 1.1,
      temperature: 0.22,
      tint: 0.03,
      shadowTint: [0.04, 0.015, -0.01],
      highlightTint: [0.09, 0.05, -0.03],
      grain: 0.04,
      vignette: 0.22,
      halation: 0.14,
      monochrome: 0,
      fade: 0.03,
    },
  },
  {
    id: "fujiClassic",
    label: "Fuji Classic",
    tagline: "Hijau-teal editorial",
    swatchColor: "#789C92",
    cssFilterFallback: "contrast(1.12) saturate(0.88) hue-rotate(-6deg) brightness(1.0)",
    uniforms: {
      exposure: 0.0,
      contrast: 1.14,
      saturation: 0.86,
      temperature: -0.05,
      tint: -0.06,
      shadowTint: [-0.02, 0.03, 0.03],
      highlightTint: [0.04, 0.02, -0.02],
      grain: 0.06,
      vignette: 0.24,
      halation: 0.05,
      monochrome: 0,
      fade: 0.055,
    },
  },
  {
    id: "cinestill800t",
    label: "Cinestill 800T",
    tagline: "Halation lampu malam",
    swatchColor: "#8C3B2B",
    cssFilterFallback: "contrast(1.14) saturate(1.08) hue-rotate(-8deg) brightness(0.98)",
    uniforms: {
      exposure: -0.02,
      contrast: 1.15,
      saturation: 1.06,
      temperature: -0.14,
      tint: 0.02,
      shadowTint: [-0.03, 0.02, 0.06],
      highlightTint: [0.12, 0.02, -0.02],
      grain: 0.085,
      vignette: 0.34,
      halation: 0.32,
      monochrome: 0,
      fade: 0.035,
    },
  },
  {
    id: "dispo98",
    label: "Dispo '98",
    tagline: "Kamera sekali pakai 35mm",
    swatchColor: "#D5B87A",
    cssFilterFallback: "contrast(1.18) saturate(1.15) sepia(0.28) brightness(0.99)",
    uniforms: {
      exposure: 0.02,
      contrast: 1.2,
      saturation: 1.14,
      temperature: 0.16,
      tint: -0.02,
      shadowTint: [0.02, 0.035, 0.01],
      highlightTint: [0.08, 0.05, -0.03],
      grain: 0.13,
      vignette: 0.44,
      halation: 0.12,
      monochrome: 0,
      fade: 0.075,
    },
  },
  {
    id: "ilfordNoir",
    label: "Ilford Noir",
    tagline: "Hitam-putih klasik",
    swatchColor: "#57534E",
    cssFilterFallback: "grayscale(1) contrast(1.24) brightness(1.01)",
    uniforms: {
      exposure: 0.01,
      contrast: 1.28,
      saturation: 0,
      temperature: 0,
      tint: 0,
      shadowTint: [0, 0, 0],
      highlightTint: [0, 0, 0],
      grain: 0.095,
      vignette: 0.36,
      halation: 0.04,
      monochrome: 1,
      fade: 0.04,
    },
  },
];

export const CAMERA_FILTER_MAP: Record<CameraFilterId, CameraFilterPreset> = Object.fromEntries(
  CAMERA_FILTERS.map((preset) => [preset.id, preset])
) as Record<CameraFilterId, CameraFilterPreset>;

export function isValidCameraFilterId(value: string): value is CameraFilterId {
  return (ALLOWED_CAMERA_FILTER_IDS as readonly string[]).includes(value);
}

export function formatRetroDateStamp(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function getSupportedVideoMimeType(): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return "";
  }
  const candidates = [
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

export interface AdaptiveCameraProfile {
  isLowEnd: boolean;
  targetFps: number;
  idealWidth: number;
  idealHeight: number;
  maxExportEdge: number;
  jpegQuality: number;
  videoBitsPerSecond: number;
}

export function getAdaptiveCameraProfile(device?: {
  hardwareConcurrency?: number;
  deviceMemory?: number;
}): AdaptiveCameraProfile {
  const nav =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;
  const cores = device?.hardwareConcurrency ?? nav?.hardwareConcurrency;
  const memory = device?.deviceMemory ?? nav?.deviceMemory;
  const isLowEnd =
    (typeof cores === "number" && cores <= 4) ||
    (typeof memory === "number" && memory <= 4);

  if (isLowEnd) {
    return {
      isLowEnd: true,
      targetFps: 24,
      idealWidth: 960,
      idealHeight: 540,
      maxExportEdge: 1280,
      jpegQuality: 0.84,
      videoBitsPerSecond: 1_400_000,
    };
  }
  return {
    isLowEnd: false,
    targetFps: 30,
    idealWidth: 1280,
    idealHeight: 720,
    maxExportEdge: 1600,
    jpegQuality: 0.88,
    videoBitsPerSecond: 2_400_000,
  };
}

export function getNextVisibleCount(
  current: number,
  total: number,
  batchSize = 18
): number {
  return Math.min(Math.max(0, total), Math.max(0, current) + Math.max(1, batchSize));
}
