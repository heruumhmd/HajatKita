import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { getSql, resetDbClientForTests } from "../../src/db/index.ts";
import { ensureSchemaMigrations } from "../../src/db/migrate.ts";
import { GET as getSession } from "../../src/app/api/moments/session/route.ts";
import { POST as createUploadSession } from "../../src/app/api/moments/upload-session/route.ts";
import { PUT as mockUploadPut } from "../../src/app/api/moments/mock-upload/[id]/route.ts";
import { POST as completeUpload } from "../../src/app/api/moments/media/[id]/complete/route.ts";
import { DELETE as deleteMedia } from "../../src/app/api/moments/media/[id]/route.ts";
import { GET as previewMedia } from "../../src/app/api/moments/media/[id]/preview/route.ts";
import { GET as driveConnect } from "../../src/app/api/moments/drive/connect/route.ts";
import { POST as driveDisconnect } from "../../src/app/api/moments/drive/disconnect/route.ts";
import { MAX_GUEST_VIDEOS, GUEST_SESSION_COOKIE } from "../../src/lib/moments-constants.ts";

process.env.DATABASE_URL = "pglite://memory";
process.env.AUTH_SECRET = "api-test-secret-key-at-least-32-chars-long";
process.env.MOMENTS_DRIVE_TEST_MODE = "1";

function cookieHeader(token) {
  return `${GUEST_SESSION_COOKIE}=${token}`;
}

test.before(async () => {
  await resetDbClientForTests();
  await ensureSchemaMigrations();
});

test.after(async () => {
  await resetDbClientForTests();
});

test("Moments API: session, upload, preview, delete restore, IDOR, quota 15 videos, and host auth", async () => {
  // 1. Unauthenticated host Drive endpoints return 401
  const connectRes = await driveConnect(new NextRequest("http://localhost:3000/api/moments/drive/connect"));
  assert.equal(connectRes.status, 401);

  const disconnectRes = await driveDisconnect(
    new NextRequest("http://localhost:3000/api/moments/drive/disconnect", { method: "POST" })
  );
  assert.equal(disconnectRes.status, 401);

  // 2. Guest A initializes session (gets HttpOnly cookie & 0/100, 0/15)
  const sessARes = await getSession(new NextRequest("http://localhost:3000/api/moments/session"));
  assert.equal(sessARes.status, 200);
  const sessACookie = sessARes.cookies.get(GUEST_SESSION_COOKIE)?.value;
  assert.ok(sessACookie);
  const sessAData = await sessARes.json();
  assert.equal(sessAData.quota.photosUsed, 0);
  assert.equal(sessAData.quota.photosLimit, 100);
  assert.equal(sessAData.quota.videosUsed, 0);
  assert.equal(sessAData.quota.videosLimit, 15);

  // 3. Guest B initializes separate session
  const sessBRes = await getSession(new NextRequest("http://localhost:3000/api/moments/session"));
  const sessBCookie = sessBRes.cookies.get(GUEST_SESSION_COOKIE)?.value;
  assert.ok(sessBCookie);
  assert.notEqual(sessACookie, sessBCookie);

  // 4. Guest A uploads 1 photo through full resumable flow
  const initPhotoRes = await createUploadSession(
    new NextRequest("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(sessACookie),
      },
      body: JSON.stringify({
        mediaType: "photo",
        mimeType: "image/jpeg",
        byteSize: 16,
        filterPreset: "portra400",
        guestName: "Budi",
      }),
    })
  );
  assert.equal(initPhotoRes.status, 200);
  const initPhotoData = await initPhotoRes.json();
  assert.ok(initPhotoData.mediaId);

  const putPhotoRes = await mockUploadPut(
    new NextRequest(initPhotoData.uploadUrl, {
      method: "PUT",
      headers: { "content-type": "image/jpeg" },
      body: Buffer.from("fake-jpeg-bytes1"),
    }),
    { params: Promise.resolve({ id: initPhotoData.mediaId }) }
  );
  assert.equal(putPhotoRes.status, 200);
  const putPhotoData = await putPhotoRes.json();

  const completePhotoRes = await completeUpload(
    new NextRequest(`http://localhost:3000/api/moments/media/${initPhotoData.mediaId}/complete`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(sessACookie),
      },
      body: JSON.stringify({ driveFileId: putPhotoData.id }),
    }),
    { params: Promise.resolve({ id: initPhotoData.mediaId }) }
  );
  assert.equal(completePhotoRes.status, 200);
  const completePhotoData = await completePhotoRes.json();
  assert.equal(completePhotoData.quota.photosUsed, 1);

  // 5. Guest A can preview own photo; Guest B gets 403 (IDOR protection)
  const previewARes = await previewMedia(
    new NextRequest(`http://localhost:3000/api/moments/media/${initPhotoData.mediaId}/preview`, {
      headers: { cookie: cookieHeader(sessACookie) },
    }),
    { params: Promise.resolve({ id: initPhotoData.mediaId }) }
  );
  assert.equal(previewARes.status, 200);

  const previewBRes = await previewMedia(
    new NextRequest(`http://localhost:3000/api/moments/media/${initPhotoData.mediaId}/preview`, {
      headers: { cookie: cookieHeader(sessBCookie) },
    }),
    { params: Promise.resolve({ id: initPhotoData.mediaId }) }
  );
  assert.equal(previewBRes.status, 403);

  // 6. Guest B cannot delete Guest A's photo (403)
  const delBRes = await deleteMedia(
    new NextRequest(`http://localhost:3000/api/moments/media/${initPhotoData.mediaId}`, {
      method: "DELETE",
      headers: { cookie: cookieHeader(sessBCookie) },
    }),
    { params: Promise.resolve({ id: initPhotoData.mediaId }) }
  );
  assert.equal(delBRes.status, 403);

  // 7. Guest A deletes own photo -> quota restored to 0/100
  const delARes = await deleteMedia(
    new NextRequest(`http://localhost:3000/api/moments/media/${initPhotoData.mediaId}`, {
      method: "DELETE",
      headers: { cookie: cookieHeader(sessACookie) },
    }),
    { params: Promise.resolve({ id: initPhotoData.mediaId }) }
  );
  assert.equal(delARes.status, 200);
  const delAData = await delARes.json();
  assert.equal(delAData.quota.photosUsed, 0);

  // 8. Quota enforcement: 15 videos allowed, 16th returns 409, delete 1 restores slot
  const db = getSql();
  const sessRow = (await db`SELECT id FROM guest_camera_sessions WHERE id = ${sessAData.sessionId}::uuid LIMIT 1`)[0];
  let firstVideoId = "";
  for (let i = 0; i < MAX_GUEST_VIDEOS; i++) {
    const inserted = await db`
      INSERT INTO guest_media_items (session_id, media_type, status, file_name, mime_type, byte_size, filter_preset)
      VALUES (${String(sessRow.id)}::uuid, 'video', 'uploaded', ${`vid_${i}.mp4`}, 'video/mp4', 1000, 'asli')
      RETURNING id
    `;
    if (i === 0) firstVideoId = String(inserted[0].id);
  }

  const video16Res = await createUploadSession(
    new NextRequest("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(sessACookie),
      },
      body: JSON.stringify({
        mediaType: "video",
        mimeType: "video/mp4",
        byteSize: 2048,
        filterPreset: "dispo98",
      }),
    })
  );
  assert.equal(video16Res.status, 409);

  // Delete 1 video -> next upload succeeds
  const delVidRes = await deleteMedia(
    new NextRequest(`http://localhost:3000/api/moments/media/${firstVideoId}`, {
      method: "DELETE",
      headers: { cookie: cookieHeader(sessACookie) },
    }),
    { params: Promise.resolve({ id: firstVideoId }) }
  );
  assert.equal(delVidRes.status, 200);

  const retryVidRes = await createUploadSession(
    new NextRequest("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(sessACookie),
      },
      body: JSON.stringify({
        mediaType: "video",
        mimeType: "video/mp4",
        byteSize: 2048,
        filterPreset: "ilfordNoir",
      }),
    })
  );
  assert.equal(retryVidRes.status, 200);
});
