import { NextRequest, NextResponse } from "next/server";
import { getMomentsDriveFolderId } from "@/lib/env";
import { MAX_VIDEO_BYTES, mediaIdParamSchema } from "@/lib/moments-constants";
import { readRequestBodyWithCap } from "@/server/moments/drive-http";
import {
  isTestDriveModeEnabled,
  storeMockDriveFile,
} from "@/server/moments/google-drive-service";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isTestDriveModeEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id } = await context.params;
  const parsed = mediaIdParamSchema.safeParse(id);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid media ID" }, { status: 400 });
  }

  const bodyResult = await readRequestBodyWithCap(req, MAX_VIDEO_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }
  const bytes = bodyResult.bytes;
  if (bytes.length === 0) {
    return NextResponse.json({ error: "Empty upload body" }, { status: 400 });
  }
  const mimeType = req.headers.get("content-type") || "application/octet-stream";
  const driveFileId = `mock_${parsed.data}`;

  storeMockDriveFile({
    id: driveFileId,
    mediaId: parsed.data,
    fileName: `mock_${parsed.data}`,
    mimeType,
    bytes,
    folderId: getMomentsDriveFolderId(),
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json({
    id: driveFileId,
    name: `mock_${parsed.data}`,
    mimeType,
    size: String(bytes.length),
  });
}
