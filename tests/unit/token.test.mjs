import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import {
  createWorkspaceToken,
  verifyWorkspaceToken,
  generateSecureInviteCode,
} from "../../src/lib/auth-token.ts";

test("Token Suite: Unit Tests (v2 Canonical JSON + Revocation)", async (t) => {
  const originalEnvSecret = process.env.AUTH_SECRET;
  const TEST_SECRET = "super-secret-key-at-least-32-chars-long-test";

  await t.test("Valid v2 token roundtrip succeeds with email, weddingId, and tokenVersion", () => {
    process.env.AUTH_SECRET = TEST_SECRET;
    const token = createWorkspaceToken("Bride@Example.Com ", "wed-uuid-1234", 30, 3);
    const result = verifyWorkspaceToken(token);

    assert.equal(result.valid, true);
    assert.equal(result.email, "bride@example.com");
    assert.equal(result.weddingId, "wed-uuid-1234");
    assert.equal(result.tokenVersion, 3);
  });

  await t.test("SECURITY: Delimiter injection email containing ':' is rejected on create", () => {
    process.env.AUTH_SECRET = TEST_SECRET;
    assert.throws(() => {
      createWorkspaceToken("victim@example.test:injected", "wed-123");
    }, /Invalid email/i);
  });

  await t.test("Tampered payload is rejected", () => {
    process.env.AUTH_SECRET = TEST_SECRET;
    const token = createWorkspaceToken("alice@example.test", "wed-123");
    const [payloadB64, sigB64] = token.split(".");
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    payload.email = "attacker@example.test";
    const tamperedB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");

    assert.equal(verifyWorkspaceToken(`${tamperedB64}.${sigB64}`).valid, false);
  });

  await t.test("Expired token is rejected even with valid signature", () => {
    process.env.AUTH_SECRET = TEST_SECRET;
    const expiredToken = createWorkspaceToken("alice@example.test", "wed-123", -1);
    assert.equal(verifyWorkspaceToken(expiredToken).valid, false);
  });

  await t.test("Malformed tokens and legacy v1 format are rejected", () => {
    process.env.AUTH_SECRET = TEST_SECRET;
    assert.equal(verifyWorkspaceToken("").valid, false);
    assert.equal(verifyWorkspaceToken("not-a-valid-token").valid, false);
    assert.equal(verifyWorkspaceToken("a.b.c").valid, false);

    const legacy = Buffer.from(
      JSON.stringify({ email: "a@b.com", weddingId: "w", expiresAt: Date.now() + 99999, signature: "aa" }),
      "utf8"
    ).toString("base64url");
    assert.equal(verifyWorkspaceToken(legacy).valid, false);
  });

  await t.test("Token signed with a different secret is rejected", () => {
    const sigOther = crypto
      .createHmac("sha256", "different-secret-key-32-chars-long")
      .update(Buffer.from(JSON.stringify({ v: 2, email: "qa@example.test", weddingId: "w", tokenVersion: 0, exp: Date.now() + 99999 })).toString("base64url"))
      .digest("base64url");
    const payloadB64 = Buffer.from(
      JSON.stringify({ v: 2, email: "qa@example.test", weddingId: "w", tokenVersion: 0, exp: Date.now() + 99999 })
    ).toString("base64url");
    process.env.AUTH_SECRET = TEST_SECRET;
    assert.equal(verifyWorkspaceToken(`${payloadB64}.${sigOther}`).valid, false);
  });

  await t.test("Token generation throws if AUTH_SECRET is unset", () => {
    delete process.env.AUTH_SECRET;
    assert.throws(() => createWorkspaceToken("user@example.test", "wed-test"), /AUTH_SECRET/i);
  });

  await t.test("generateSecureInviteCode returns CSPRNG HAJAT-XXXXXX codes", () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateSecureInviteCode()));
    assert.equal(codes.size, 20);
    for (const c of codes) {
      assert.match(c, /^HAJAT-[A-HJ-NP-Z2-9]{6}$/);
    }
  });

  if (originalEnvSecret) {
    process.env.AUTH_SECRET = originalEnvSecret;
  }
});
