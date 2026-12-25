import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { ensureSchemaMigrations } from "../../src/db/migrate.ts";
import { getSql, resetDbClientForTests } from "../../src/db/index.ts";
import { createWorkspaceToken } from "../../src/lib/auth-token.ts";
import { GET as syncGET, POST as syncPOST } from "../../src/app/api/wedding/sync/route.ts";
import { POST as loginPOST } from "../../src/app/api/auth/login/route.ts";
import { POST as logoutPOST } from "../../src/app/api/auth/logout/route.ts";
import { POST as pairPOST } from "../../src/app/api/partner/pair/route.ts";
import { POST as unpairPOST } from "../../src/app/api/partner/unpair/route.ts";
import { POST as inviteCodePOST } from "../../src/app/api/wedding/invite-code/route.ts";
import { POST as resetPOST } from "../../src/app/api/wedding/reset/route.ts";

test("Real PostgreSQL Integration Suite (Cross-Device & Security)", async (t) => {
  process.env.AUTH_SECRET = "integration-test-auth-secret-key-32-chars";
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = "pglite://memory";
  }

  await ensureSchemaMigrations();
  const db = getSql();
  assert.ok(db, "Database client must be initialized");

  const ownerEmail = "qa-owner@example.test";
  const partnerEmail = "qa-partner@example.test";

  t.after(async () => {
    if (process.env.DATABASE_URL?.startsWith("pglite://")) {
      await resetDbClientForTests();
    }
  });

  await t.test("1. Passwordless POST /api/auth/login returns 410 Gone", async () => {
    const res = await loginPOST();
    assert.equal(res.status, 410);
  });

  await t.test("2. Cross-device save, scalar update, and OCC 409 conflict preserve edits", async () => {
    const tokenA = createWorkspaceToken(ownerEmail, "new", 30, 0);

    // Device A creates initial wedding
    const createReq = new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hajat-token": tokenA },
      body: JSON.stringify({
        wedding: { title: "Pernikahan QA", city: "Bandung", targetBudget: 80000000, slug: "qa-couple-2026" },
        user: { name: "Owner QA", role: "GROOM", avatarCardId: "cat-prince" },
        guests: [{ id: "g-1", name: "Tamu Satu", pax: 2, category: "VIP", envelopeAmount: 500000, _updatedAt: 100 }],
        checklist: [{ id: "chk-1", title: "Booking Venue", status: "TODO", _updatedAt: 100 }],
        postWedding: [
          { id: "pw-claimable", name: "Air Fryer", roomCategory: "Dapur", brand: "Philips", price: 1500000, purchaseUrl: "https://example.test/af", priority: "MUST_HAVE", isGiftClaimable: true, isAcquired: false },
          { id: "pw-private", name: "Brankas Privat", roomCategory: "Kamar", brand: "Safe", price: 2000000, isGiftClaimable: false, isAcquired: false },
        ],
        savingContributions: [{ id: "sc-1", label: "Tabungan Awal", amount: 10000000, percentage: 100, color: "#000" }],
      }),
    });
    const createRes = await syncPOST(createReq);
    assert.equal(createRes.status, 200);
    const created = await createRes.json();
    assert.equal(created.success, true);
    assert.equal(created.version, 0);
    assert.ok(created.weddingId);
    assert.match(created.inviteCode, /^HAJAT-/);

    // Device B (same account) updates city & adds checklist item (v0 -> v1)
    const deviceBReq = new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hajat-token": tokenA },
      body: JSON.stringify({
        baseVersion: 0,
        wedding: { city: "Yogyakarta", targetBudget: 120000000 },
        user: { name: "Owner QA", role: "GROOM", avatarCardId: "penguin-groom" },
        guests: [{ id: "g-1", name: "Tamu Satu", pax: 4, category: "VIP", envelopeAmount: 500000, _updatedAt: 200 }],
        checklist: [
          { id: "chk-1", title: "Booking Venue", status: "COMPLETED", _updatedAt: 200 },
          { id: "chk-2", title: "Cek KUA", status: "TODO", _updatedAt: 200 },
        ],
      }),
    });
    const deviceBRes = await syncPOST(deviceBReq);
    assert.equal(deviceBRes.status, 200);
    const deviceBData = await deviceBRes.json();
    assert.equal(deviceBData.version, 1);
    assert.equal(deviceBData.user.avatarCardId, "penguin-groom");

    // Device A submits STALE baseVersion 0 -> MUST get 409 Conflict (NOT overwrite Device B!)
    const staleReq = new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hajat-token": tokenA },
      body: JSON.stringify({
        baseVersion: 0,
        wedding: { city: "Bandung", targetBudget: 80000000 },
        checklist: [{ id: "chk-3", title: "Pilih MUA", status: "TODO", _updatedAt: 250 }],
      }),
    });
    const staleRes = await syncPOST(staleReq);
    assert.equal(staleRes.status, 409);
    const staleBody = await staleRes.json();
    assert.equal(staleBody.conflict, true);
    assert.equal(staleBody.version, 1);
    assert.equal(staleBody.wedding.city, "Yogyakarta");

    // Device A retries with version 1 -> converges cleanly
    const retryReq = new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hajat-token": tokenA },
      body: JSON.stringify({
        baseVersion: 1,
        wedding: { city: "Yogyakarta", targetBudget: 120000000 },
        checklist: [{ id: "chk-3", title: "Pilih MUA", status: "TODO", _updatedAt: 250 }],
        deletedItemIds: ["sc-1"],
      }),
    });
    const retryRes = await syncPOST(retryReq);
    assert.equal(retryRes.status, 200);
    const retryBody = await retryRes.json();
    assert.equal(retryBody.version, 2);
    assert.equal(retryBody.planData.checklist.length, 3);
    assert.equal(retryBody.planData.savingContributions.length, 0);
  });

  await t.test("3. Public registry serializer & CLAIM_GIFT isGiftClaimable guard", async () => {
    const pubRes = await syncGET(new NextRequest("http://localhost:3000/api/wedding/sync?slug=qa-couple-2026"));
    assert.equal(pubRes.status, 200);
    const pubBody = await pubRes.json();
    assert.equal(pubBody.planData.postWedding.length, 1);
    assert.equal(pubBody.planData.postWedding[0].roomCategory, "Dapur");
    assert.equal(pubBody.planData.postWedding[0].price, 1500000);

    // Non-claimable item MUST be rejected with 403
    const forbidRes = await syncPOST(new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CLAIM_GIFT",
        slug: "qa-couple-2026",
        itemId: "pw-private",
        friendName: "Attacker",
      }),
    }));
    assert.equal(forbidRes.status, 403);

    // Claimable item succeeds once, second claim returns 409
    const claimRes1 = await syncPOST(new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CLAIM_GIFT",
        slug: "qa-couple-2026",
        itemId: "pw-claimable",
        friendName: "Budi",
      }),
    }));
    assert.equal(claimRes1.status, 200);

    const claimRes2 = await syncPOST(new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CLAIM_GIFT",
        slug: "qa-couple-2026",
        itemId: "pw-claimable",
        friendName: "Siti",
      }),
    }));
    assert.equal(claimRes2.status, 409);
  });

  await t.test("4. Public RSVP preserves existing guest envelopeAmount & category", async () => {
    const rsvpRes = await syncPOST(new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RSVP",
        slug: "qa-couple-2026",
        guest: { name: "Tamu Satu", pax: 2, rsvpStatus: "CONFIRMED_ATTENDING", notes: "Selamat!" },
      }),
    }));
    assert.equal(rsvpRes.status, 200);

    const rows = await db`SELECT plan_data FROM weddings WHERE LOWER(slug) = 'qa-couple-2026' LIMIT 1`;
    const plan = JSON.parse(String(rows[0].plan_data));
    const g1 = plan.guests.find((g) => g.id === "g-1");
    assert.equal(g1.envelopeAmount, 500000);
    assert.equal(g1.category, "VIP");
  });

  await t.test("5. Invite code rotation, atomic pair/unpair, and version bump", async () => {
    const tokenOwner = createWorkspaceToken(ownerEmail, "new", 30, 0);
    const tokenPartner = createWorkspaceToken(partnerEmail, "new", 30, 0);

    const rotRes = await inviteCodePOST(new NextRequest("http://localhost:3000/api/wedding/invite-code", {
      method: "POST",
      headers: { "x-hajat-token": tokenOwner },
    }));
    assert.equal(rotRes.status, 200);
    const rotBody = await rotRes.json();
    const activeCode = rotBody.inviteCode;

    const pairRes = await pairPOST(new NextRequest("http://localhost:3000/api/partner/pair", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hajat-token": tokenPartner },
      body: JSON.stringify({ inviteCode: activeCode, userName: "Partner QA" }),
    }));
    assert.equal(pairRes.status, 200);
    const pairBody = await pairRes.json();
    assert.equal(pairBody.wedding.isPartnerConnected, true);

    const unpairRes = await unpairPOST(new NextRequest("http://localhost:3000/api/partner/unpair", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hajat-token": tokenOwner },
      body: JSON.stringify({ weddingId: pairBody.wedding.id }),
    }));
    assert.equal(unpairRes.status, 200);
    const unpairBody = await unpairRes.json();
    assert.notEqual(unpairBody.inviteCode, activeCode);
    assert.ok(unpairBody.version > pairBody.wedding.version);
  });

  await t.test("6. Server reset clears plan data permanently and bumps version", async () => {
    const tokenOwner = createWorkspaceToken(ownerEmail, "new", 30, 0);
    const res = await resetPOST(new NextRequest("http://localhost:3000/api/wedding/reset", {
      method: "POST",
      headers: { "x-hajat-token": tokenOwner },
    }));
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.planData.checklist.length, 0);
    assert.equal(body.planData.guests.length, 0);
  });

  await t.test("7. Logout increments token_version and revokes old workspace token", async () => {
    const oldToken = createWorkspaceToken(ownerEmail, "new", 30, 0);
    const logoutRes = await logoutPOST(new NextRequest("http://localhost:3000/api/auth/logout", {
      method: "POST",
      headers: { "x-hajat-token": oldToken },
    }));
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await syncGET(new NextRequest("http://localhost:3000/api/wedding/sync", {
      method: "GET",
      headers: { "x-hajat-token": oldToken },
    }));
    assert.equal(afterLogoutRes.status, 401);
  });
});
