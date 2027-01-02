export interface CachedDrivePreview {
  bytes: Buffer;
  contentType: string;
}

const MAX_THUMB_CACHE_ENTRIES = 60;
const MAX_THUMB_CACHE_BYTES = 8 * 1024 * 1024;

const globalForPreviewCache = globalThis as typeof globalThis & {
  __hajatDrivePreviewCache?: Map<string, CachedDrivePreview>;
  __hajatDrivePreviewCacheBytes?: number;
  __hajatDrivePreviewInFlight?: Map<string, Promise<CachedDrivePreview | null>>;
};

function getCache(): Map<string, CachedDrivePreview> {
  if (!globalForPreviewCache.__hajatDrivePreviewCache) {
    globalForPreviewCache.__hajatDrivePreviewCache = new Map();
    globalForPreviewCache.__hajatDrivePreviewCacheBytes = 0;
  }
  return globalForPreviewCache.__hajatDrivePreviewCache;
}

export function getPreviewInFlightMap(): Map<string, Promise<CachedDrivePreview | null>> {
  if (!globalForPreviewCache.__hajatDrivePreviewInFlight) {
    globalForPreviewCache.__hajatDrivePreviewInFlight = new Map();
  }
  return globalForPreviewCache.__hajatDrivePreviewInFlight;
}

export function getCachedDrivePreview(driveFileId: string): CachedDrivePreview | undefined {
  const cache = getCache();
  const hit = cache.get(driveFileId);
  if (!hit) return undefined;
  cache.delete(driveFileId);
  cache.set(driveFileId, hit);
  return hit;
}

export function setCachedDrivePreview(driveFileId: string, item: CachedDrivePreview): void {
  if (item.bytes.length > MAX_THUMB_CACHE_BYTES / 2) return;
  const cache = getCache();
  let totalBytes = globalForPreviewCache.__hajatDrivePreviewCacheBytes ?? 0;

  const existing = cache.get(driveFileId);
  if (existing) {
    totalBytes -= existing.bytes.length;
    cache.delete(driveFileId);
  }

  while (
    cache.size >= MAX_THUMB_CACHE_ENTRIES ||
    totalBytes + item.bytes.length > MAX_THUMB_CACHE_BYTES
  ) {
    const oldestKey = cache.keys().next().value;
    if (!oldestKey) break;
    const oldest = cache.get(oldestKey);
    cache.delete(oldestKey);
    if (oldest) totalBytes -= oldest.bytes.length;
  }

  cache.set(driveFileId, item);
  globalForPreviewCache.__hajatDrivePreviewCacheBytes = Math.max(0, totalBytes + item.bytes.length);
}

export function deleteCachedDrivePreview(driveFileId: string): void {
  const cache = getCache();
  const existing = cache.get(driveFileId);
  if (existing) {
    cache.delete(driveFileId);
    globalForPreviewCache.__hajatDrivePreviewCacheBytes = Math.max(
      0,
      (globalForPreviewCache.__hajatDrivePreviewCacheBytes ?? 0) - existing.bytes.length
    );
  }
}

export function clearDrivePreviewCache(): void {
  globalForPreviewCache.__hajatDrivePreviewCache?.clear();
  globalForPreviewCache.__hajatDrivePreviewCacheBytes = 0;
}
