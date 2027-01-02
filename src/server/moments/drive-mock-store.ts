export interface MockDriveFileRecord {
  id: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  folderId: string;
  createdAt: string;
}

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
  getMockStore().set(record.id, record);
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
