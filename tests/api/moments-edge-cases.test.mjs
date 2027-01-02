import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { getSql, resetDbClientForTests } from "../../src/db/index.ts";
import { ensureSchemaMigrations } from "../../src/db/migrate.ts";
import { GET as getSession, PATCH as patchSession } from "../../src/app/api/moments/session/route.ts";
import { POST as createUploadSession } from "../../src/app/api/moments/upload-session/route.ts";
import { PUT as mockUploadPut } from "../../src/app/api/moments/mock-upload/[id]/route.ts";
import { POST as completeUpload } from "../../src/app/api/moments/media/[id]/complete/route.ts";
import { POST as directUpload } from "../../src/app/api/moments/media/[id]/direct/route.ts";
import { DELETE as deleteMedia } from "../../src/app/api/moments/media/[id]/route.ts";
import { GET as previewMedia } from "../../src/app/api/moments/media/[id]/preview/route.ts";
import {
  ALLOWED_CAMERA_FILTER_IDS,
  GUEST_SESSION_COOKIE,
  MAX_DIRECT_FALLBACK_BYTES,
  MAX_GUEST_PHOTOS,
  MAX_GUEST_VIDEOS,
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
} from "../../src/lib/moments-constants.ts";
import {
  getValidDriveAccessToken,
  isTestDriveModeEnabled,
  resetDriveAuthCacheForTests,
} from "../../src/server/moments/google-drive-auth.ts";
import { getHostMomentsSummary } from "../../src/server/moments/session-service.ts";
import { resetMemoryRateLimitsForTests } from "../../src/server/rate-limit.ts";

process.env.DATABASE_URL = "pglite://memory";
process.env.AUTH_SECRET = "api-test-edge-cases-secret-key-at-least-32-chars";
process.env.MOMENTS_DRIVE_TEST_MODE = "1";

function cookieHeader(token) {
  return `${GUEST_SESSION_COOKIE}=${token}`;
}

function makeReq(url, init = {}) {
  return new NextRequest(url, init);
}

test.before(async () => {
  resetMemoryRateLimitsForTests();
  await resetDbClientForTests();
  await ensureSchemaMigrations();
});

test.after(async () => {
  await resetDbClientForTests();
});

test("Edge Case 1: 550 concurrent wedding guests behind ONE shared venue Wi-Fi NAT IP", async () => {
  const VENUE_IP = "203.0.113.10";
  const TOTAL_GUESTS = 550;
  const PHOTO_GUESTS = 500;

  // Phase 1: 550 simultaneous session initializations from 1 shared IP
  const sessionResponses = await Promise.all(
    Array.from({ length: TOTAL_GUESTS }, () =>
      getSession(
        makeReq("http://localhost:3000/api/moments/session", {
          headers: { "x-vercel-forwarded-for": VENUE_IP },
        })
      )
    )
  );

  const guests = [];
  const seenSessionIds = new Set();
  const seenCookies = new Set();
  for (let i = 0; i < sessionResponses.length; i++) {
    const res = sessionResponses[i];
    assert.equal(res.status, 200, `Guest #${i} session init failed with ${res.status}`);
    const cookie = res.cookies.get(GUEST_SESSION_COOKIE)?.value;
    assert.ok(cookie, `Guest #${i} missing cookie`);
    const data = await res.json();
    assert.equal(seenSessionIds.has(data.sessionId), false, `Duplicate sessionId at #${i}`);
    assert.equal(seenCookies.has(cookie), false, `Duplicate cookie at #${i}`);
    seenSessionIds.add(data.sessionId);
    seenCookies.add(cookie);
    guests.push({
      index: i,
      sessionId: data.sessionId,
      cookie,
      mediaType: i < PHOTO_GUESTS ? "photo" : "video",
      mediaId: "",
      driveFileId: "",
    });
  }

  // Phase 2: 550 simultaneous upload-session requests from the SAME shared IP
  const nameSamples = ["Budi", "Siti & Andi", "Pak RT 🎉", "  ", null, "Rina\u0000Tamu"];
  const uploadInitResponses = await Promise.all(
    guests.map((g) => {
      const preset = ALLOWED_CAMERA_FILTER_IDS[g.index % ALLOWED_CAMERA_FILTER_IDS.length];
      const guestName = nameSamples[g.index % nameSamples.length];
      return createUploadSession(
        makeReq("http://localhost:3000/api/moments/upload-session", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-vercel-forwarded-for": VENUE_IP,
            cookie: cookieHeader(g.cookie),
          },
          body: JSON.stringify({
            mediaType: g.mediaType,
            mimeType: g.mediaType === "photo" ? "image/jpeg" : "video/mp4",
            byteSize: g.mediaType === "photo" ? 32 : 64,
            filterPreset: preset,
            guestName,
          }),
        })
      );
    })
  );

  const seenMediaIds = new Set();
  for (let i = 0; i < uploadInitResponses.length; i++) {
    const res = uploadInitResponses[i];
    assert.equal(res.status, 200, `Guest #${i} upload-session failed with HTTP ${res.status}`);
    const data = await res.json();
    assert.ok(data.mediaId);
    assert.equal(seenMediaIds.has(data.mediaId), false, `Duplicate mediaId at #${i}`);
    seenMediaIds.add(data.mediaId);
    guests[i].mediaId = data.mediaId;
  }

  // Phase 3: 550 simultaneous PUT + complete calls
  const completeResults = await Promise.all(
    guests.map(async (g) => {
      const mimeType = g.mediaType === "photo" ? "image/jpeg" : "video/mp4";
      const putRes = await mockUploadPut(
        makeReq(`http://localhost:3000/api/moments/mock-upload/${g.mediaId}`, {
          method: "PUT",
          headers: { "content-type": mimeType },
          body: Buffer.from(`guest-media-${g.index}-${g.mediaType}`),
        }),
        { params: Promise.resolve({ id: g.mediaId }) }
      );
      assert.equal(putRes.status, 200, `Guest #${g.index} mock PUT failed`);
      const putData = await putRes.json();
      g.driveFileId = putData.id;

      const compRes = await completeUpload(
        makeReq(`http://localhost:3000/api/moments/media/${g.mediaId}/complete`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-vercel-forwarded-for": VENUE_IP,
            cookie: cookieHeader(g.cookie),
          },
          body: JSON.stringify({ driveFileId: putData.id }),
        }),
        { params: Promise.resolve({ id: g.mediaId }) }
      );
      assert.equal(compRes.status, 200, `Guest #${g.index} complete failed`);
      return compRes.json();
    })
  );

  for (let i = 0; i < guests.length; i++) {
    const q = completeResults[i].quota;
    if (guests[i].mediaType === "photo") {
      assert.equal(q.photosUsed, 1, `Guest #${i} photo quota mismatch`);
      assert.equal(q.videosUsed, 0, `Guest #${i} unexpected video quota`);
    } else {
      assert.equal(q.photosUsed, 0, `Guest #${i} unexpected photo quota`);
      assert.equal(q.videosUsed, 1, `Guest #${i} video quota mismatch`);
    }
  }

  // Phase 4: Cross-guest IDOR spot checks (Guest #0 vs Guest #549)
  const g0 = guests[0];
  const gLast = guests[TOTAL_GUESTS - 1];
  const idorPreview = await previewMedia(
    makeReq(`http://localhost:3000/api/moments/media/${g0.mediaId}/preview`, {
      headers: { cookie: cookieHeader(gLast.cookie) },
    }),
    { params: Promise.resolve({ id: g0.mediaId }) }
  );
  assert.equal(idorPreview.status, 403);

  const idorComplete = await completeUpload(
    makeReq(`http://localhost:3000/api/moments/media/${g0.mediaId}/complete`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(gLast.cookie),
      },
      body: JSON.stringify({ driveFileId: g0.driveFileId }),
    }),
    { params: Promise.resolve({ id: g0.mediaId }) }
  );
  assert.equal(idorComplete.status, 403);

  const idorDirect = await directUpload(
    makeReq(`http://localhost:3000/api/moments/media/${g0.mediaId}/direct`, {
      method: "POST",
      headers: {
        "content-type": "image/jpeg",
        cookie: cookieHeader(gLast.cookie),
      },
      body: Buffer.from("idor-bytes"),
    }),
    { params: Promise.resolve({ id: g0.mediaId }) }
  );
  assert.equal(idorDirect.status, 403);

  const idorDelete = await deleteMedia(
    makeReq(`http://localhost:3000/api/moments/media/${g0.mediaId}`, {
      method: "DELETE",
      headers: { cookie: cookieHeader(gLast.cookie) },
    }),
    { params: Promise.resolve({ id: g0.mediaId }) }
  );
  assert.equal(idorDelete.status, 403);

  // Phase 5: Host summary aggregates 550 guests accurately and paginates items to 120
  const summaryBefore = await getHostMomentsSummary();
  assert.equal(summaryBefore.stats.activeGuests, 550);
  assert.equal(summaryBefore.stats.totalPhotos, 500);
  assert.equal(summaryBefore.stats.totalVideos, 50);
  assert.equal(summaryBefore.items.length, 120);

  // Phase 6: Mixed concurrent write wave (50 deletes + 50 new photo uploads simultaneously)
  const toDelete = guests.slice(0, 50);
  const toUploadSecond = guests.slice(50, 100);
  await Promise.all([
    ...toDelete.map(async (g) => {
      const delRes = await deleteMedia(
        makeReq(`http://localhost:3000/api/moments/media/${g.mediaId}`, {
          method: "DELETE",
          headers: { cookie: cookieHeader(g.cookie) },
        }),
        { params: Promise.resolve({ id: g.mediaId }) }
      );
      assert.equal(delRes.status, 200);
    }),
    ...toUploadSecond.map(async (g) => {
      const initRes = await createUploadSession(
        makeReq("http://localhost:3000/api/moments/upload-session", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-vercel-forwarded-for": VENUE_IP,
            cookie: cookieHeader(g.cookie),
          },
          body: JSON.stringify({
            mediaType: "photo",
            mimeType: "image/jpeg",
            byteSize: 24,
            filterPreset: "nusantara",
          }),
        })
      );
      assert.equal(initRes.status, 200);
      const initData = await initRes.json();
      const putRes = await mockUploadPut(
        makeReq(initData.uploadUrl, {
          method: "PUT",
          headers: { "content-type": "image/jpeg" },
          body: Buffer.from(`second-${g.index}`),
        }),
        { params: Promise.resolve({ id: initData.mediaId }) }
      );
      const putData = await putRes.json();
      const compRes = await completeUpload(
        makeReq(`http://localhost:3000/api/moments/media/${initData.mediaId}/complete`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: cookieHeader(g.cookie),
          },
          body: JSON.stringify({ driveFileId: putData.id }),
        }),
        { params: Promise.resolve({ id: initData.mediaId }) }
      );
      assert.equal(compRes.status, 200);
    }),
  ]);

  const summaryAfter = await getHostMomentsSummary();
  assert.equal(summaryAfter.stats.totalPhotos, 500);
  assert.equal(summaryAfter.stats.totalVideos, 50);
  assert.equal(summaryAfter.stats.activeGuests, 500);
});

test("Edge Case 2: Per-session burst rate limit isolates abusers from innocent guests on same NAT IP", async () => {
  const SHARED_IP = "203.0.113.55";
  const spamSess = await getSession(makeReq("http://localhost:3000/api/moments/session"));
  const spamCookie = spamSess.cookies.get(GUEST_SESSION_COOKIE)?.value;
  const innocentSess = await getSession(makeReq("http://localhost:3000/api/moments/session"));
  const innocentCookie = innocentSess.cookies.get(GUEST_SESSION_COOKIE)?.value;

  const statuses = [];
  for (let i = 0; i < 35; i++) {
    const res = await createUploadSession(
      makeReq("http://localhost:3000/api/moments/upload-session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-vercel-forwarded-for": SHARED_IP,
          cookie: cookieHeader(spamCookie),
        },
        body: JSON.stringify({
          mediaType: "photo",
          mimeType: "image/jpeg",
          byteSize: 128,
          filterPreset: "asli",
        }),
      })
    );
    statuses.push(res.status);
    if (res.status === 429) {
      assert.ok(res.headers.get("retry-after"), "429 must include Retry-After header");
    }
  }

  assert.equal(statuses.slice(0, 30).every((s) => s === 200), true);
  assert.equal(statuses.slice(30).every((s) => s === 429), true);

  // Innocent guest on the SAME IP is unaffected
  const innocentRes = await createUploadSession(
    makeReq("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-vercel-forwarded-for": SHARED_IP,
        cookie: cookieHeader(innocentCookie),
      },
      body: JSON.stringify({
        mediaType: "photo",
        mimeType: "image/jpeg",
        byteSize: 128,
        filterPreset: "portra400",
      }),
    })
  );
  assert.equal(innocentRes.status, 200);
});

test("Edge Case 3: Atomic parallel quota race prevents exceeding 15 videos or 100 photos", async () => {
  // Video race: 20 parallel requests for fresh guest -> exactly 15 allowed, 5 conflict (409)
  const vidSess = await getSession(makeReq("http://localhost:3000/api/moments/session"));
  const vidCookie = vidSess.cookies.get(GUEST_SESSION_COOKIE)?.value;
  const vidData = await vidSess.json();

  const vidResponses = await Promise.all(
    Array.from({ length: 20 }, () =>
      createUploadSession(
        makeReq("http://localhost:3000/api/moments/upload-session", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: cookieHeader(vidCookie),
          },
          body: JSON.stringify({
            mediaType: "video",
            mimeType: "video/mp4",
            byteSize: 512,
            filterPreset: "asli",
          }),
        })
      )
    )
  );
  const vidOk = vidResponses.filter((r) => r.status === 200).length;
  const vidConflict = vidResponses.filter((r) => r.status === 409).length;
  assert.equal(vidOk, MAX_GUEST_VIDEOS);
  assert.equal(vidConflict, 5);

  const db = getSql();
  const vidCountRows = await db`
    SELECT COUNT(*)::int AS cnt FROM guest_media_items
    WHERE session_id = ${vidData.sessionId}::uuid AND media_type = 'video' AND status IN ('uploaded', 'pending')
  `;
  assert.equal(Number(vidCountRows[0].cnt), MAX_GUEST_VIDEOS);

  // Photo race: seed 98 uploaded photos, fire 8 parallel requests -> exactly 2 allowed, 6 conflict
  const photoSess = await getSession(makeReq("http://localhost:3000/api/moments/session"));
  const photoCookie = photoSess.cookies.get(GUEST_SESSION_COOKIE)?.value;
  const photoData = await photoSess.json();
  for (let i = 0; i < MAX_GUEST_PHOTOS - 2; i++) {
    await db`
      INSERT INTO guest_media_items (session_id, media_type, status, file_name, mime_type, byte_size, filter_preset)
      VALUES (${photoData.sessionId}::uuid, 'photo', 'uploaded', ${`seed_${i}.jpg`}, 'image/jpeg', 100, 'asli')
    `;
  }

  const photoResponses = await Promise.all(
    Array.from({ length: 8 }, () =>
      createUploadSession(
        makeReq("http://localhost:3000/api/moments/upload-session", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: cookieHeader(photoCookie),
          },
          body: JSON.stringify({
            mediaType: "photo",
            mimeType: "image/jpeg",
            byteSize: 256,
            filterPreset: "fujiClassic",
          }),
        })
      )
    )
  );
  const photoOk = photoResponses.filter((r) => r.status === 200).length;
  const photoConflict = photoResponses.filter((r) => r.status === 409).length;
  assert.equal(photoOk, 2);
  assert.equal(photoConflict, 6);

  const photoCountRows = await db`
    SELECT COUNT(*)::int AS cnt FROM guest_media_items
    WHERE session_id = ${photoData.sessionId}::uuid AND media_type = 'photo' AND status IN ('uploaded', 'pending')
  `;
  assert.equal(Number(photoCountRows[0].cnt), MAX_GUEST_PHOTOS);
});

test("Edge Case 4: Single-flight OAuth token refresh prevents thundering herd across 500 concurrent calls", async () => {
  const prevFetch = globalThis.fetch;
  const prevTestMode = process.env.MOMENTS_DRIVE_TEST_MODE;
  const prevRefreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;
  const prevClientId = process.env.GOOGLE_CLIENT_ID;
  const prevClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  let fetchCalls = 0;
  process.env.MOMENTS_DRIVE_TEST_MODE = "0";
  process.env.GOOGLE_DRIVE_REFRESH_TOKEN = "mock_refresh_token_value";
  process.env.GOOGLE_CLIENT_ID = "mock-client-id";
  process.env.GOOGLE_CLIENT_SECRET = "mock-client-secret";
  resetDriveAuthCacheForTests();

  globalThis.fetch = async (url) => {
    assert.equal(String(url), "https://oauth2.googleapis.com/token");
    fetchCalls += 1;
    if (fetchCalls === 1) {
      return new Response(JSON.stringify({ error: "temporarily_unavailable" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
    return new Response(
      JSON.stringify({ access_token: "single_flight_token", expires_in: 3600 }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };

  try {
    const wave1 = await Promise.all(
      Array.from({ length: 500 }, () => getValidDriveAccessToken())
    );
    assert.equal(wave1.every((t) => t.accessToken === "single_flight_token"), true);
    assert.equal(fetchCalls, 2);

    const wave2 = await Promise.all(
      Array.from({ length: 500 }, () => getValidDriveAccessToken())
    );
    assert.equal(wave2.every((t) => t.accessToken === "single_flight_token"), true);
    assert.equal(fetchCalls, 2);
  } finally {
    globalThis.fetch = prevFetch;
    process.env.MOMENTS_DRIVE_TEST_MODE = prevTestMode;
    if (prevRefreshToken === undefined) delete process.env.GOOGLE_DRIVE_REFRESH_TOKEN;
    else process.env.GOOGLE_DRIVE_REFRESH_TOKEN = prevRefreshToken;
    if (prevClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevClientId;
    if (prevClientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = prevClientSecret;
    resetDriveAuthCacheForTests();
  }
});

test("Edge Case 5: Expired pending slots free quota and reject late completion (410)", async () => {
  const sess = await getSession(makeReq("http://localhost:3000/api/moments/session"));
  const cookie = sess.cookies.get(GUEST_SESSION_COOKIE)?.value;
  const sessData = await sess.json();
  const db = getSql();

  let expiredMediaId = "";
  for (let i = 0; i < MAX_GUEST_VIDEOS; i++) {
    const inserted = await db`
      INSERT INTO guest_media_items (session_id, media_type, status, file_name, mime_type, byte_size, filter_preset, created_at)
      VALUES (${sessData.sessionId}::uuid, 'video', 'pending', ${`exp_${i}.mp4`}, 'video/mp4', 1000, 'asli', NOW() - INTERVAL '16 minutes')
      RETURNING id
    `;
    if (i === 0) expiredMediaId = String(inserted[0].id);
  }

  const refreshSess = await getSession(
    makeReq("http://localhost:3000/api/moments/session", {
      headers: { cookie: cookieHeader(cookie) },
    })
  );
  const refreshData = await refreshSess.json();
  assert.equal(refreshData.quota.videosUsed, 0);

  const newUpload = await createUploadSession(
    makeReq("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(cookie),
      },
      body: JSON.stringify({
        mediaType: "video",
        mimeType: "video/mp4",
        byteSize: 1024,
        filterPreset: "asli",
      }),
    })
  );
  assert.equal(newUpload.status, 200);

  const lateComplete = await completeUpload(
    makeReq(`http://localhost:3000/api/moments/media/${expiredMediaId}/complete`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(cookie),
      },
      body: JSON.stringify({ driveFileId: `mock_${expiredMediaId}` }),
    }),
    { params: Promise.resolve({ id: expiredMediaId }) }
  );
  assert.equal(lateComplete.status, 410);

  const lateDirect = await directUpload(
    makeReq(`http://localhost:3000/api/moments/media/${expiredMediaId}/direct`, {
      method: "POST",
      headers: {
        "content-type": "video/mp4",
        cookie: cookieHeader(cookie),
      },
      body: Buffer.from("late-bytes"),
    }),
    { params: Promise.resolve({ id: expiredMediaId }) }
  );
  assert.equal(lateDirect.status, 410);
});

test("Edge Case 6: Idempotent complete/delete, tamper protection, and direct fallback boundaries", async () => {
  const sess = await getSession(makeReq("http://localhost:3000/api/moments/session"));
  const cookie = sess.cookies.get(GUEST_SESSION_COOKIE)?.value;

  const initRes = await createUploadSession(
    makeReq("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(cookie),
      },
      body: JSON.stringify({
        mediaType: "photo",
        mimeType: "image/jpeg",
        byteSize: 100,
        filterPreset: "asli",
      }),
    })
  );
  const { mediaId, uploadUrl } = await initRes.json();

  // Direct fallback boundary tests
  const zeroDirect = await directUpload(
    makeReq(`http://localhost:3000/api/moments/media/${mediaId}/direct`, {
      method: "POST",
      headers: { "content-type": "image/jpeg", cookie: cookieHeader(cookie) },
      body: Buffer.alloc(0),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  assert.equal(zeroDirect.status, 400);

  const hugeDirect = await directUpload(
    makeReq(`http://localhost:3000/api/moments/media/${mediaId}/direct`, {
      method: "POST",
      headers: { "content-type": "image/jpeg", cookie: cookieHeader(cookie) },
      body: Buffer.alloc(MAX_DIRECT_FALLBACK_BYTES + 1),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  assert.equal(hugeDirect.status, 413);

  const badMimeDirect = await directUpload(
    makeReq(`http://localhost:3000/api/moments/media/${mediaId}/direct`, {
      method: "POST",
      headers: { "content-type": "text/html", cookie: cookieHeader(cookie) },
      body: Buffer.from("<script>alert(1)</script>"),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  assert.equal(badMimeDirect.status, 422);

  // Valid upload via mock PUT + duplicate complete idempotency
  const putRes = await mockUploadPut(
    makeReq(uploadUrl, {
      method: "PUT",
      headers: { "content-type": "image/jpeg" },
      body: Buffer.from("valid-image-bytes"),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  const { id: driveFileId } = await putRes.json();

  const comp1 = await completeUpload(
    makeReq(`http://localhost:3000/api/moments/media/${mediaId}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: JSON.stringify({ driveFileId }),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  const comp2 = await completeUpload(
    makeReq(`http://localhost:3000/api/moments/media/${mediaId}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: JSON.stringify({ driveFileId }),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  assert.equal(comp1.status, 200);
  assert.equal(comp2.status, 200);
  assert.equal((await comp2.json()).quota.photosUsed, 1);

  // Tampered driveFileId rejected
  const compTamper = await completeUpload(
    makeReq(`http://localhost:3000/api/moments/media/${mediaId}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: JSON.stringify({ driveFileId: "mock_other_file_id" }),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  assert.equal(compTamper.status, 409);

  // Duplicate direct upload on completed item rejected
  const dupDirect = await directUpload(
    makeReq(`http://localhost:3000/api/moments/media/${mediaId}/direct`, {
      method: "POST",
      headers: { "content-type": "image/jpeg", cookie: cookieHeader(cookie) },
      body: Buffer.from("dup"),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  assert.equal(dupDirect.status, 409);

  // 5 concurrent DELETE requests are idempotent
  const dels = await Promise.all(
    Array.from({ length: 5 }, () =>
      deleteMedia(
        makeReq(`http://localhost:3000/api/moments/media/${mediaId}`, {
          method: "DELETE",
          headers: { cookie: cookieHeader(cookie) },
        }),
        { params: Promise.resolve({ id: mediaId }) }
      )
    )
  );
  assert.equal(dels.every((r) => r.status === 200), true);

  // Complete on deleted item rejected (no resurrection)
  const compDeleted = await completeUpload(
    makeReq(`http://localhost:3000/api/moments/media/${mediaId}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: JSON.stringify({ driveFileId }),
    }),
    { params: Promise.resolve({ id: mediaId }) }
  );
  assert.equal(compDeleted.status, 409);
});

test("Edge Case 7: Malformed JSON, invalid UUIDs, control chars, disconnected Drive, and Vercel guard", async () => {
  const sess = await getSession(makeReq("http://localhost:3000/api/moments/session"));
  const cookie = sess.cookies.get(GUEST_SESSION_COOKIE)?.value;

  // Malformed JSON -> 400
  const badPatch = await patchSession(
    makeReq("http://localhost:3000/api/moments/session", {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: "{bad",
    })
  );
  assert.equal(badPatch.status, 400);

  const badUploadJson = await createUploadSession(
    makeReq("http://localhost:3000/api/moments/upload-session", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: "{bad",
    })
  );
  assert.equal(badUploadJson.status, 400);

  const badCompleteJson = await completeUpload(
    makeReq("http://localhost:3000/api/moments/media/00000000-0000-4000-8000-000000000001/complete", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: "{bad",
    }),
    { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }) }
  );
  assert.equal(badCompleteJson.status, 400);

  // Invalid UUID -> 400 across all ID routes
  for (const call of [
    completeUpload(makeReq("http://localhost:3000/api/moments/media/not-a-uuid/complete", { method: "POST" }), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    }),
    directUpload(makeReq("http://localhost:3000/api/moments/media/not-a-uuid/direct", { method: "POST" }), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    }),
    previewMedia(makeReq("http://localhost:3000/api/moments/media/not-a-uuid/preview"), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    }),
    deleteMedia(makeReq("http://localhost:3000/api/moments/media/not-a-uuid", { method: "DELETE" }), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    }),
  ]) {
    assert.equal((await call).status, 400);
  }

  // Boundary byte sizes -> 422
  for (const badPayload of [
    { mediaType: "photo", mimeType: "image/jpeg", byteSize: 0 },
    { mediaType: "photo", mimeType: "image/jpeg", byteSize: -10 },
    { mediaType: "photo", mimeType: "image/jpeg", byteSize: 12.5 },
    { mediaType: "photo", mimeType: "image/jpeg", byteSize: MAX_PHOTO_BYTES + 1 },
    { mediaType: "video", mimeType: "video/mp4", byteSize: MAX_VIDEO_BYTES + 1 },
  ]) {
    const res = await createUploadSession(
      makeReq("http://localhost:3000/api/moments/upload-session", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
        body: JSON.stringify(badPayload),
      })
    );
    assert.equal(res.status, 422);
  }

  // Guest name sanitization & max length
  const blankNameRes = await patchSession(
    makeReq("http://localhost:3000/api/moments/session", {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: JSON.stringify({ guestName: "   " }),
    })
  );
  assert.equal((await blankNameRes.json()).guestName, null);

  const ctrlNameRes = await patchSession(
    makeReq("http://localhost:3000/api/moments/session", {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: JSON.stringify({ guestName: "Budi\r\n\u0000<tag>" }),
    })
  );
  assert.equal((await ctrlNameRes.json()).guestName, "Budi<tag>");

  const tooLongName = await patchSession(
    makeReq("http://localhost:3000/api/moments/session", {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
      body: JSON.stringify({ guestName: "a".repeat(81) }),
    })
  );
  assert.equal(tooLongName.status, 422);

  // Disconnected Drive -> 503 & Vercel production guard disables mock mode
  const prevTestMode = process.env.MOMENTS_DRIVE_TEST_MODE;
  const prevVercel = process.env.VERCEL;
  try {
    process.env.MOMENTS_DRIVE_TEST_MODE = "0";
    const discRes = await createUploadSession(
      makeReq("http://localhost:3000/api/moments/upload-session", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieHeader(cookie) },
        body: JSON.stringify({ mediaType: "photo", mimeType: "image/jpeg", byteSize: 100 }),
      })
    );
    assert.equal(discRes.status, 503);

    process.env.MOMENTS_DRIVE_TEST_MODE = "1";
    process.env.VERCEL = "1";
    assert.equal(isTestDriveModeEnabled(), false);
    const blockedMock = await mockUploadPut(
      makeReq("http://localhost:3000/api/moments/mock-upload/00000000-0000-4000-8000-000000000001", {
        method: "PUT",
        body: Buffer.from("nope"),
      }),
      { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }) }
    );
    assert.equal(blockedMock.status, 404);
  } finally {
    process.env.MOMENTS_DRIVE_TEST_MODE = prevTestMode;
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});
