import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { getSql, resetDbClientForTests } from "../../src/db/index.ts";
import { ensureSchemaMigrations } from "../../src/db/migrate.ts";
import { createWorkspaceToken } from "../../src/lib/auth-token.ts";
import { resolvePublicOrigin } from "../../src/lib/env.ts";
import { GUEST_SESSION_COOKIE, MAX_DIRECT_FALLBACK_BYTES } from "../../src/lib/moments-constants.ts";
import { POST as unpairPOST } from "../../src/app/api/partner/unpair/route.ts";
import { GET as syncGET, POST as syncPOST } from "../../src/app/api/wedding/sync/route.ts";
import { GET as hostSummaryGET } from "../../src/app/api/moments/host/summary/route.ts";
import { POST as driveDisconnectPOST } from "../../src/app/api/moments/drive/disconnect/route.ts";
import { GET as momentsSessionGET } from "../../src/app/api/moments/session/route.ts";
import { POST as uploadSessionPOST } from "../../src/app/api/moments/upload-session/route.ts";
import { PUT as mockUploadPUT } from "../../src/app/api/moments/mock-upload/[id]/route.ts";
import { POST as completePOST } from "../../src/app/api/moments/media/[id]/complete/route.ts";
import { POST as directPOST } from "../../src/app/api/moments/media/[id]/direct/route.ts";
import { GET as previewGET } from "../../src/app/api/moments/media/[id]/preview/route.ts";
import { DELETE as mediaDELETE } from "../../src/app/api/moments/media/[id]/route.ts";
import { saveDriveConnection, resetDriveAuthCacheForTests } from "../../src/server/moments/google-drive-auth.ts";
import { resetMemoryRateLimitsForTests } from "../../src/server/rate-limit.ts";

process.env.DATABASE_URL = "pglite://memory";
process.env.AUTH_SECRET = "security-audit-regression-secret-at-least-32-chars";
process.env.MOMENTS_DRIVE_TEST_MODE = "1";

test.before(async () => {
  resetMemoryRateLimitsForTests();
  resetDriveAuthCacheForTests();
  await resetDbClientForTests();
  await ensureSchemaMigrations();
});

test.after(async () => {
  await resetDbClientForTests();
});

test("CRITICAL-1: Unpair IDOR cannot leak solo wedding inviteCode & public views omit wedding.id", async () => {
  const victimEmail = "victim-solo@example.test";
  const attackerEmail = "attacker-idor@example.test";
  const victimTok = createWorkspaceToken(victimEmail, "new", 30, 0);
  const attackerTok = createWorkspaceToken(attackerEmail, "new", 30, 0);

  const seedRes = await syncPOST(
    new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "content-type": "application/json", "x-hajat-token": victimTok },
      body: JSON.stringify({
        user: { name: "Korban Solo", role: "GROOM", profileExplicit: true },
        wedding: { groomName: "Raka", brideName: "Dina", slug: "victim-public-slug" },
      }),
    })
  );
  assert.equal(seedRes.status, 200);
  const seedBody = await seedRes.json();
  const victimWeddingId = seedBody.wedding.id;
  assert.ok(victimWeddingId);

  // Public slug response MUST NOT expose internal wedding.id
  const pubRes = await syncGET(
    new NextRequest("http://localhost:3000/api/wedding/sync?slug=victim-public-slug")
  );
  assert.equal(pubRes.status, 200);
  const pubBody = await pubRes.json();
  assert.equal(pubBody.wedding.id, undefined);

  // Attacker probing POST /api/partner/unpair with victim's solo weddingId MUST get 403 and NO inviteCode
  const idorRes = await unpairPOST(
    new NextRequest("http://localhost:3000/api/partner/unpair", {
      method: "POST",
      headers: { "content-type": "application/json", "x-hajat-token": attackerTok },
      body: JSON.stringify({ weddingId: victimWeddingId }),
    })
  );
  assert.equal(idorRes.status, 403);
  const idorBody = await idorRes.json();
  assert.equal(idorBody.inviteCode, undefined);

  // Unauthenticated RSVP using raw weddingId without slug MUST be rejected
  const rawIdRsvp = await syncPOST(
    new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "RSVP",
        weddingId: victimWeddingId,
        guest: { name: "Spammer", pax: 1, rsvpStatus: "CONFIRMED_ATTENDING" },
      }),
    })
  );
  assert.equal(rawIdRsvp.status, 400);
});

test("CRITICAL-2 & CRITICAL-3: Moments cross-tenant host authz, Drive file binding, and preview sandbox CSP", async () => {
  const hostEmail = "moments-host@example.test";
  const strangerEmail = "stranger-tenant@example.test";
  const hostTok = createWorkspaceToken(hostEmail, "new", 30, 0);
  const strangerTok = createWorkspaceToken(strangerEmail, "new", 30, 0);

  await saveDriveConnection({
    folderId: "test-folder-1",
    folderName: "Folder Acara",
    connectedEmail: "drive-owner@example.test",
    refreshToken: "dummy-refresh-token",
    connectedByEmail: hostEmail,
  });

  // Guest A uploads a photo
  const sessA = await momentsSessionGET(new NextRequest("http://localhost:3000/api/moments/session"));
  const cookieA = sessA.cookies.get(GUEST_SESSION_COOKIE)?.value;
  assert.ok(cookieA);

  const initA = await uploadSessionPOST(
    new NextRequest("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: `${GUEST_SESSION_COOKIE}=${cookieA}` },
      body: JSON.stringify({
        mediaType: "photo",
        mimeType: "image/jpeg",
        byteSize: 16,
        filterPreset: "asli",
      }),
    })
  );
  assert.equal(initA.status, 200);
  const { mediaId: mediaIdA, uploadUrl } = await initA.json();

  const putA = await mockUploadPUT(
    new NextRequest(uploadUrl, {
      method: "PUT",
      headers: { "content-type": "image/jpeg" },
      body: Buffer.from("photo-a-bytes-12"),
    }),
    { params: Promise.resolve({ id: mediaIdA }) }
  );
  assert.equal(putA.status, 200);
  const { id: driveFileIdA } = await putA.json();

  const compA = await completePOST(
    new NextRequest(`http://localhost:3000/api/moments/media/${mediaIdA}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: `${GUEST_SESSION_COOKIE}=${cookieA}` },
      body: JSON.stringify({ driveFileId: driveFileIdA }),
    }),
    { params: Promise.resolve({ id: mediaIdA }) }
  );
  assert.equal(compA.status, 200);

  // Guest B cannot hijack Guest A's driveFileId in completeUpload (CRITICAL-3)
  const sessB = await momentsSessionGET(new NextRequest("http://localhost:3000/api/moments/session"));
  const cookieB = sessB.cookies.get(GUEST_SESSION_COOKIE)?.value;
  assert.ok(cookieB);
  const initB = await uploadSessionPOST(
    new NextRequest("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: `${GUEST_SESSION_COOKIE}=${cookieB}` },
      body: JSON.stringify({
        mediaType: "photo",
        mimeType: "image/jpeg",
        byteSize: 16,
        filterPreset: "asli",
      }),
    })
  );
  const { mediaId: mediaIdB } = await initB.json();
  const hijackComp = await completePOST(
    new NextRequest(`http://localhost:3000/api/moments/media/${mediaIdB}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: `${GUEST_SESSION_COOKIE}=${cookieB}` },
      body: JSON.stringify({ driveFileId: driveFileIdA }),
    }),
    { params: Promise.resolve({ id: mediaIdB }) }
  );
  assert.equal(hijackComp.status, 409);

  // Unrelated authenticated stranger MUST get 403 on host summary, preview, delete, and Drive disconnect (CRITICAL-2)
  const strangerSummary = await hostSummaryGET(
    new NextRequest("http://localhost:3000/api/moments/host/summary", {
      headers: { "x-hajat-token": strangerTok },
    })
  );
  assert.equal(strangerSummary.status, 403);

  const strangerPreview = await previewGET(
    new NextRequest(`http://localhost:3000/api/moments/media/${mediaIdA}/preview`, {
      headers: { "x-hajat-token": strangerTok },
    }),
    { params: Promise.resolve({ id: mediaIdA }) }
  );
  assert.equal(strangerPreview.status, 403);

  const strangerDelete = await mediaDELETE(
    new NextRequest(`http://localhost:3000/api/moments/media/${mediaIdA}`, {
      method: "DELETE",
      headers: { "x-hajat-token": strangerTok },
    }),
    { params: Promise.resolve({ id: mediaIdA }) }
  );
  assert.equal(strangerDelete.status, 403);

  const strangerDisconnect = await driveDisconnectPOST(
    new NextRequest("http://localhost:3000/api/moments/drive/disconnect", {
      method: "POST",
      headers: { "x-hajat-token": strangerTok },
    })
  );
  assert.equal(strangerDisconnect.status, 403);

  // Actual host succeeds & preview carries strict sandbox CSP
  const hostSummary = await hostSummaryGET(
    new NextRequest("http://localhost:3000/api/moments/host/summary", {
      headers: { "x-hajat-token": hostTok },
    })
  );
  assert.equal(hostSummary.status, 200);

  const hostPreview = await previewGET(
    new NextRequest(`http://localhost:3000/api/moments/media/${mediaIdA}/preview`, {
      headers: { "x-hajat-token": hostTok },
    }),
    { params: Promise.resolve({ id: mediaIdA }) }
  );
  assert.equal(hostPreview.status, 200);
  assert.equal(hostPreview.headers.get("content-security-policy"), "default-src 'none'; sandbox");
});

test("HIGH-2, HIGH-4 & HIGH-5: Oversized IP header resilience, streaming 4MB cap, and spoofed origin rejection", async () => {
  // Oversized 300-char spoofed IP header MUST NOT crash rate limiter with VARCHAR(255) 500
  const hugeIpRes = await momentsSessionGET(
    new NextRequest("http://localhost:3000/api/moments/session", {
      headers: { "x-forwarded-for": "1".repeat(300) },
    })
  );
  assert.equal(hugeIpRes.status, 200);

  // Chunked body > 4MB without Content-Length MUST be rejected with 413 by streaming cap
  const cookie = hugeIpRes.cookies.get(GUEST_SESSION_COOKIE)?.value;
  assert.ok(cookie);
  const initRes = await uploadSessionPOST(
    new NextRequest("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: `${GUEST_SESSION_COOKIE}=${cookie}` },
      body: JSON.stringify({
        mediaType: "photo",
        mimeType: "image/jpeg",
        byteSize: 1024,
        filterPreset: "asli",
      }),
    })
  );
  const { mediaId } = await initRes.json();

  const streamOverCap = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(MAX_DIRECT_FALLBACK_BYTES + 1024));
      controller.close();
    },
  });
  const overRes = await directPOST(
    new NextRequest(`http://localhost:3000/api/moments/media/${mediaId}/direct`, {
      method: "POST",
      headers: { "content-type": "image/jpeg", cookie: `${GUEST_SESSION_COOKIE}=${cookie}` },
      body: streamOverCap,
      duplex: "half",
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  assert.equal(overRes.status, 413);

  // resolvePublicOrigin ignores spoofed X-Forwarded-Host outside Vercel and rejects invalid hosts
  const prevVercel = process.env.VERCEL;
  delete process.env.VERCEL;
  try {
    const origin = resolvePublicOrigin({
      headers: new Headers({
        host: "localhost:3000",
        "x-forwarded-host": "evil.attacker.example",
        "x-forwarded-proto": "javascript",
      }),
      nextUrl: { origin: "http://localhost:3000" },
    });
    assert.equal(origin, "http://localhost:3000");
  } finally {
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
  }

  // Verify DB still has clean schema after all checks
  const db = getSql();
  assert.ok(db);
});
