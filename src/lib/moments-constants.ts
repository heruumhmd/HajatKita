import { z } from "zod";

export const MAX_GUEST_PHOTOS = 100;
export const MAX_GUEST_VIDEOS = 15;
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 250 * 1024 * 1024;
export const MAX_DIRECT_FALLBACK_BYTES = 4 * 1024 * 1024;
export const MAX_VIDEO_DURATION_SECONDS = 180;

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
export const PENDING_UPLOAD_TTL_MINUTES = 15;

export const DEFAULT_DRIVE_FOLDER_ID = "19gTkLralcABCUF8tazlTnr5lGi0cInE3";
export const GUEST_SESSION_COOKIE = "hajat_camera_session";
export const DRIVE_OAUTH_STATE_COOKIE = "hajat_drive_oauth_state";

export const ALLOWED_PHOTO_MIMES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export const ALLOWED_VIDEO_MIMES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/3gpp",
] as const;

export const ALLOWED_CAMERA_FILTER_IDS = [
  "asli",
  "portra400",
  "nusantara",
  "fujiClassic",
  "cinestill800t",
  "dispo98",
  "ilfordNoir",
] as const;

export type MediaType = "photo" | "video";
export type MediaStatus = "pending" | "uploaded" | "deleted";

export interface GuestQuota {
  photosUsed: number;
  photosLimit: number;
  videosUsed: number;
  videosLimit: number;
}

export interface GuestMediaItemDto {
  id: string;
  mediaType: MediaType;
  fileName: string;
  mimeType: string;
  byteSize: number;
  filterPreset: string;
  guestName: string | null;
  driveFileId: string | null;
  driveWebViewLink: string | null;
  previewUrl: string;
  createdAt: string;
}

export interface DriveConnectionStatusDto {
  connected: boolean;
  needsReconnect?: boolean;
  source: "db" | "env" | "test" | "none";
  folderId: string;
  folderName: string | null;
  folderUrl: string;
  connectedEmail: string | null;
  updatedAt: string | null;
  oauthConfigured: boolean;
}

export interface MomentsSessionResponse {
  sessionId: string;
  guestName: string | null;
  quota: GuestQuota;
  driveReady: boolean;
  folderUrl: string;
  items: GuestMediaItemDto[];
}

export interface HostMomentsSummaryResponse {
  drive: DriveConnectionStatusDto;
  stats: {
    totalPhotos: number;
    totalVideos: number;
    activeGuests: number;
  };
  items: GuestMediaItemDto[];
}

export function normalizeMimeType(raw: string): string {
  return raw.split(";")[0].trim().toLowerCase();
}

export function isAllowedMimeForType(mimeType: string, mediaType: MediaType): boolean {
  const clean = normalizeMimeType(mimeType);
  if (mediaType === "photo") {
    return (ALLOWED_PHOTO_MIMES as readonly string[]).includes(clean);
  }
  return (ALLOWED_VIDEO_MIMES as readonly string[]).includes(clean);
}

export function mimeTypeToExtension(mimeType: string, mediaType: MediaType): string {
  const clean = normalizeMimeType(mimeType);
  switch (clean) {
    case "image/jpeg":
    case "image/jpg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/heic":
      return "heic";
    case "image/heif":
      return "heif";
    case "video/mp4":
      return "mp4";
    case "video/webm":
      return "webm";
    case "video/quicktime":
      return "mov";
    case "video/3gpp":
      return "3gp";
    default:
      return mediaType === "photo" ? "jpg" : "mp4";
  }
}

export const uploadSessionRequestSchema = z
  .object({
    mediaType: z.enum(["photo", "video"]),
    mimeType: z.string().trim().min(3).max(120),
    byteSize: z.number().int().positive(),
    filterPreset: z.enum(ALLOWED_CAMERA_FILTER_IDS).optional().default("asli"),
    guestName: z.string().trim().max(80).optional().nullable(),
  })
  .superRefine((val, ctx) => {
    if (!isAllowedMimeForType(val.mimeType, val.mediaType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mimeType"],
        message: "Format file tidak didukung.",
      });
    }
    const maxBytes = val.mediaType === "photo" ? MAX_PHOTO_BYTES : MAX_VIDEO_BYTES;
    if (val.byteSize > maxBytes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["byteSize"],
        message:
          val.mediaType === "photo"
            ? "Ukuran foto maksimal 15 MB."
            : "Ukuran video maksimal 250 MB.",
      });
    }
  });

export const completeUploadSchema = z.object({
  driveFileId: z
    .string()
    .trim()
    .min(5)
    .max(160)
    .regex(/^[a-zA-Z0-9_-]+$/, "ID file Google Drive tidak valid."),
});

export const updateGuestNameSchema = z.object({
  guestName: z.string().trim().max(80).nullable(),
});

export const mediaIdParamSchema = z.string().uuid("ID media tidak valid.");

function sanitizeSegment(input: string | null | undefined, fallback: string): string {
  if (!input) return fallback;
  const cleaned = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function buildMediaFileName(params: {
  mediaType: MediaType;
  mimeType: string;
  filterPreset: string;
  guestName?: string | null;
  shortId: string;
  now?: Date;
}): string {
  const d = params.now ?? new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp =
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const guest = sanitizeSegment(params.guestName, "Tamu");
  const preset = sanitizeSegment(params.filterPreset, "Asli");
  const short = sanitizeSegment(params.shortId, "000000").slice(0, 8);
  const ext = mimeTypeToExtension(params.mimeType, params.mediaType);
  return `${stamp}_${guest}_${preset}_${short}.${ext}`;
}
