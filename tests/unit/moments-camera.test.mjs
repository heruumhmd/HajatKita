import test from "node:test";
import assert from "node:assert/strict";
import { resolvePublicOrigin } from "../../src/lib/env.ts";
import { encode } from "uqr";
import {
  CAMERA_FILTERS,
  CAMERA_FILTER_MAP,
  formatRetroDateStamp,
  getAdaptiveCameraProfile,
  getNextVisibleCount,
  isValidCameraFilterId,
} from "../../src/lib/camera-filters.ts";
import {
  buildMediaFileName,
  formatDurationClock,
  uploadSessionRequestSchema,
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_DURATION_SECONDS,
} from "../../src/lib/moments-constants.ts";
import { coalesceInFlight, fetchWithRetry } from "../../src/server/moments/drive-http.ts";
import {
  decryptSecret,
  encryptSecret,
  getEnvironmentDriveConnectionId,
  signOAuthState,
  verifyOAuthState,
} from "../../src/server/moments/crypto.ts";

process.env.AUTH_SECRET = "unit-test-secret-key-at-least-32-chars-long";

test("Camera filters define 7 valid presets with complete uniforms", () => {
  assert.equal(CAMERA_FILTERS.length, 7);
  for (const preset of CAMERA_FILTERS) {
    assert.equal(isValidCameraFilterId(preset.id), true);
    assert.equal(CAMERA_FILTER_MAP[preset.id].label, preset.label);
    assert.equal(preset.uniforms.shadowTint.length, 3);
    assert.equal(preset.uniforms.highlightTint.length, 3);
  }
  assert.equal(isValidCameraFilterId("unknown-filter"), false);
});

test("formatRetroDateStamp returns HH:MM:SS clock format", () => {
  const stamp = formatRetroDateStamp(new Date(2026, 11, 29, 13, 14, 45));
  assert.equal(stamp, "13:14:45");
});

test("buildMediaFileName sanitizes guest names and prevents path traversal", () => {
  const fileName = buildMediaFileName({
    mediaType: "photo",
    mimeType: "image/jpeg",
    filterPreset: "portra400",
    guestName: "../../Budi & Rina!!",
    shortId: "abc123",
    now: new Date(2026, 11, 29, 14, 30, 15),
  });
  assert.equal(fileName, "20261229_143015_Budi-Rina_portra400_abc123.jpg");
  assert.equal(fileName.includes(".."), false);
  assert.equal(fileName.includes("/"), false);
});

test("getAdaptiveCameraProfile downshifts for low-end devices and caps batching cleanly", () => {
  const lowEnd = getAdaptiveCameraProfile({ hardwareConcurrency: 2, deviceMemory: 2 });
  assert.equal(lowEnd.isLowEnd, true);
  assert.equal(lowEnd.targetFps, 24);
  assert.ok(lowEnd.videoBitsPerSecond < 2_000_000);
  assert.ok(lowEnd.maxExportEdge <= 1280);

  const standard = getAdaptiveCameraProfile({ hardwareConcurrency: 8, deviceMemory: 8 });
  assert.equal(standard.isLowEnd, false);
  assert.equal(standard.targetFps, 30);

  assert.equal(getNextVisibleCount(18, 115, 18), 36);
  assert.equal(getNextVisibleCount(108, 115, 18), 115);
});

test("video duration and size limits allow 3-minute clips (180s / 250MB)", () => {
  assert.equal(MAX_VIDEO_DURATION_SECONDS, 180);
  assert.equal(MAX_VIDEO_BYTES, 250 * 1024 * 1024);
  assert.equal(formatDurationClock(0), "0:00");
  assert.equal(formatDurationClock(65), "1:05");
  assert.equal(formatDurationClock(180), "3:00");
});

test("uploadSessionRequestSchema rejects invalid MIME and oversized videos", () => {
  const badMime = uploadSessionRequestSchema.safeParse({
    mediaType: "photo",
    mimeType: "application/x-msdownload",
    byteSize: 1024,
  });
  assert.equal(badMime.success, false);

  const oversized = uploadSessionRequestSchema.safeParse({
    mediaType: "video",
    mimeType: "video/mp4",
    byteSize: MAX_VIDEO_BYTES + 1,
  });
  assert.equal(oversized.success, false);

  const valid = uploadSessionRequestSchema.safeParse({
    mediaType: "photo",
    mimeType: "image/jpeg",
    byteSize: 2048,
    filterPreset: "nusantara",
    guestName: "Budi",
  });
  assert.equal(valid.success, true);
});

test("AES-256-GCM encryptSecret / decryptSecret round-trips and rejects tampering", () => {
  const token = "1//0gTEST_REFRESH_TOKEN_VALUE";
  const encrypted = encryptSecret(token);
  assert.ok(encrypted.startsWith("v1."));
  assert.equal(encrypted.includes(token), false);
  assert.equal(decryptSecret(encrypted), token);

  const tampered = encrypted.slice(0, -2) + (encrypted.endsWith("aa") ? "bb" : "aa");
  assert.throws(() => decryptSecret(tampered));
});

test("OAuth state signing verifies valid state and rejects expired/tampered state", () => {
  const state = signOAuthState({
    nonce: "nonce123",
    actorEmail: "host@example.com",
    exp: Date.now() + 60_000,
  });
  const verified = verifyOAuthState(state);
  assert.equal(verified?.nonce, "nonce123");
  assert.equal(verified?.actorEmail, "host@example.com");

  const expired = signOAuthState({
    nonce: "nonce123",
    actorEmail: "host@example.com",
    exp: Date.now() - 1_000,
  });
  assert.equal(verifyOAuthState(expired), null);
  assert.equal(verifyOAuthState(state + "x"), null);
});

test("getEnvironmentDriveConnectionId is deterministic per AUTH_SECRET and isolated across secrets", () => {
  const prev = process.env.AUTH_SECRET;
  try {
    process.env.AUTH_SECRET = "secret-env-alpha-at-least-32-chars-long";
    const idAlpha1 = getEnvironmentDriveConnectionId();
    const idAlpha2 = getEnvironmentDriveConnectionId();
    assert.equal(idAlpha1, idAlpha2);
    assert.ok(idAlpha1.startsWith("env_"));

    process.env.AUTH_SECRET = "secret-env-beta-at-least-32-chars-long-2";
    const idBeta = getEnvironmentDriveConnectionId();
    assert.notEqual(idAlpha1, idBeta);
  } finally {
    process.env.AUTH_SECRET = prev;
  }
});

test("resolvePublicOrigin honors Vercel forwarded headers and localhost", () => {
  const vercelOrigin = resolvePublicOrigin({
    headers: {
      get: (k) => {
        if (k === "x-forwarded-host") return "hajatkita.vercel.app";
        if (k === "x-forwarded-proto") return "https";
        return null;
      },
    },
    nextUrl: { origin: "http://localhost:3000" },
  });
  assert.equal(vercelOrigin, "https://hajatkita.vercel.app");

  const localOrigin = resolvePublicOrigin({
    headers: {
      get: (k) => (k === "host" ? "localhost:3000" : null),
    },
    nextUrl: { origin: "http://localhost:3000" },
  });
  assert.equal(localOrigin, "http://localhost:3000");
});

test("uqr generates a valid QR matrix for /camera URL", () => {
  const result = encode("https://hajatkita.vercel.app/camera", { ecc: "H", border: 2 });
  assert.ok(result.data.length >= 21);
  assert.equal(result.data.length, result.data[0].length);
});

test("coalesceInFlight deduplicates 500 concurrent calls and clears on error", async () => {
  const inflight = new Map();
  let runs = 0;

  const wave = await Promise.all(
    Array.from({ length: 500 }, () =>
      coalesceInFlight(inflight, "token-key", async () => {
        runs += 1;
        await new Promise((r) => setTimeout(r, 15));
        return "shared-value";
      })
    )
  );
  assert.equal(runs, 1);
  assert.equal(wave.every((v) => v === "shared-value"), true);
  assert.equal(inflight.size, 0);

  let shouldFail = true;
  await assert.rejects(() =>
    coalesceInFlight(inflight, "err-key", async () => {
      if (shouldFail) throw new Error("boom");
      return "recovered";
    })
  );
  assert.equal(inflight.size, 0);
  shouldFail = false;
  const recovered = await coalesceInFlight(inflight, "err-key", async () => "recovered");
  assert.equal(recovered, "recovered");
});

test("fetchWithRetry retries 429/503 transient errors and does not retry 400/403/404", async () => {
  let transientCalls = 0;
  const sleepCalls = [];
  const res = await fetchWithRetry(
    "https://example.test/upload",
    { method: "POST" },
    {
      maxRetries: 2,
      baseDelayMs: 5,
      sleepFn: async (ms) => {
        sleepCalls.push(ms);
      },
      fetchImpl: async () => {
        transientCalls += 1;
        if (transientCalls === 1) {
          return new Response("rate limited", {
            status: 429,
            headers: { "retry-after": "0" },
          });
        }
        if (transientCalls === 2) {
          return new Response("unavailable", { status: 503 });
        }
        return new Response("ok", { status: 200 });
      },
    }
  );
  assert.equal(res.status, 200);
  assert.equal(transientCalls, 3);
  assert.equal(sleepCalls.length, 2);

  for (const status of [400, 403, 404]) {
    let calls = 0;
    const nonRetryRes = await fetchWithRetry(
      "https://example.test/client-error",
      { method: "GET" },
      {
        maxRetries: 2,
        sleepFn: async () => undefined,
        fetchImpl: async () => {
          calls += 1;
          return new Response("err", { status });
        },
      }
    );
    assert.equal(nonRetryRes.status, status);
    assert.equal(calls, 1);
  }
});

test("uploadSessionRequestSchema & buildMediaFileName handle boundary and unicode edge cases", () => {
  assert.equal(
    uploadSessionRequestSchema.safeParse({
      mediaType: "photo",
      mimeType: "image/jpeg",
      byteSize: 0,
    }).success,
    false
  );
  assert.equal(
    uploadSessionRequestSchema.safeParse({
      mediaType: "photo",
      mimeType: "image/jpeg",
      byteSize: -5,
    }).success,
    false
  );
  assert.equal(
    uploadSessionRequestSchema.safeParse({
      mediaType: "photo",
      mimeType: "image/jpeg",
      byteSize: 12.5,
    }).success,
    false
  );
  assert.equal(
    uploadSessionRequestSchema.safeParse({
      mediaType: "photo",
      mimeType: "image/jpeg",
      byteSize: MAX_PHOTO_BYTES + 1,
    }).success,
    false
  );
  assert.equal(
    uploadSessionRequestSchema.safeParse({
      mediaType: "video",
      mimeType: "video/webm;codecs=vp8,opus",
      byteSize: 4096,
    }).success,
    true
  );

  const emojiName = buildMediaFileName({
    mediaType: "photo",
    mimeType: "image/jpeg",
    filterPreset: "asli",
    guestName: "🎉🎉🎉",
    shortId: "ff0011",
    now: new Date(2026, 11, 29, 10, 0, 0),
  });
  assert.equal(emojiName, "20261229_100000_Tamu_asli_ff0011.jpg");
});
