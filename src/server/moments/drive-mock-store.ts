export interface MockDriveFileRecord {
  id: string;
  mediaId?: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  folderId: string;
  createdAt: string;
}

const MAX_MOCK_ENTRIES = 600;

const globalForMockDrive = globalThis as typeof globalThis & {
  __hajatMockDriveStore?: Map<string, MockDriveFileRecord>;
};

export function isTestDriveModeEnabled(): boolean {
  return process.env.MOMENTS_DRIVE_TEST_MODE === "1" && process.env.VERCEL !== "1";
}

function getMockStore(): Map<string, MockDriveFileRecord> {
  if (!globalForMockDrive.__hajatMockDriveStore) {
    globalForMockDrive.__hajatMockDriveStore = new Map();
  }
  return globalForMockDrive.__hajatMockDriveStore;
}

export function storeMockDriveFile(record: MockDriveFileRecord): void {
  const store = getMockStore();
  if (store.has(record.id)) {
    store.delete(record.id);
  } else if (store.size >= MAX_MOCK_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  store.set(record.id, record);
}

export function getMockDriveFile(driveFileId: string): MockDriveFileRecord | undefined {
  return getMockStore().get(driveFileId);
}

export function deleteMockDriveFile(driveFileId: string): void {
  getMockStore().delete(driveFileId);
}

export function resetMockDriveStoreForTests(): void {
  globalForMockDrive.__hajatMockDriveStore?.clear();
}
