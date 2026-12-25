import { test, expect, type Browser, type BrowserContext } from "@playwright/test";
import { createWorkspaceToken } from "../../src/lib/auth-token";

const AUTH_SECRET =
  process.env.AUTH_SECRET || "e2e-test-secret-key-at-least-32-characters";

async function createAuthContext(
  browser: Browser,
  opts: { email: string; name: string; width: number; height: number }
): Promise<BrowserContext> {
  process.env.AUTH_SECRET = AUTH_SECRET;
  const token = createWorkspaceToken(opts.email, "new", 30, 0);
  const context = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
  });

  const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://localhost:3000";
  const url = new URL(baseUrl);

  await context.addCookies([
    {
      name: "hajat_workspace_token",
      value: token,
      domain: url.hostname,
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await context.route("**/api/auth/session", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { email: opts.email, name: opts.name },
        expires: "2099-01-01T00:00:00.000Z",
      }),
    });
  });

  return context;
}

test.describe("E2E: Cross-Device Partner Detection & Richest-Data Adaptive Pairing", () => {
  test("3 concurrent devices detect pairing, richest data wins, no infinite fetch loop, clean unpair", async ({
    browser,
    request,
  }) => {
    process.env.AUTH_SECRET = AUTH_SECRET;
    const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://localhost:3000";
    const suffix = Date.now();
    const emailA = `e2e-a-${suffix}@example.test`;
    const emailB = `e2e-b-${suffix}@example.test`;
    const tokA = createWorkspaceToken(emailA, "new", 30, 0);
    const tokB = createWorkspaceToken(emailB, "new", 30, 0);

    // Seed Partner A (sparser: 1 checklist item, Bandung)
    const seedARes = await request.post(`${baseUrl}/api/wedding/sync`, {
      headers: { "x-hajat-token": tokA },
      data: {
        user: { name: "Raka E2E", role: "GROOM", profileExplicit: true },
        wedding: { city: "Bandung", weddingDate: "2026-12-12" },
        checklist: [{ id: `chk-a-${suffix}`, title: "Cek KUA" }],
      },
    });
    expect(seedARes.status()).toBe(200);
    const seedA = await seedARes.json();
    const inviteCodeA: string = seedA.inviteCode;
    expect(inviteCodeA).toMatch(/^HAJAT-/);

    // Seed Partner B (richer: 4 items, Surabaya, 150M)
    const seedBRes = await request.post(`${baseUrl}/api/wedding/sync`, {
      headers: { "x-hajat-token": tokB },
      data: {
        user: { name: "Dina E2E", role: "BRIDE", profileExplicit: true },
        wedding: { city: "Surabaya", targetBudget: 150000000, weddingDate: "2026-12-20" },
        guests: [
          { id: `g-b1-${suffix}`, name: "Tamu Satu" },
          { id: `g-b2-${suffix}`, name: "Tamu Dua" },
        ],
        budgetCategories: [{ id: `b-b1-${suffix}`, name: "Catering", allocated: 50000000, spent: 0, status: "BELUM_BAYAR" }],
        seserahan: [{ id: `s-b1-${suffix}`, name: "Mukena" }],
      },
    });
    expect(seedBRes.status()).toBe(200);

    const ctxLaptopA = await createAuthContext(browser, {
      email: emailA,
      name: "Raka E2E",
      width: 1280,
      height: 800,
    });
    const ctxPhoneA = await createAuthContext(browser, {
      email: emailA,
      name: "Raka E2E",
      width: 390,
      height: 844,
    });
    const ctxPhoneB = await createAuthContext(browser, {
      email: emailB,
      name: "Dina E2E",
      width: 390,
      height: 844,
    });

    try {
      const laptopA = await ctxLaptopA.newPage();
      const phoneA = await ctxPhoneA.newPage();
      const phoneB = await ctxPhoneB.newPage();

      let laptopASyncGets = 0;
      laptopA.on("request", (req) => {
        if (req.method() === "GET" && req.url().includes("/api/wedding/sync")) {
          laptopASyncGets++;
        }
      });

      const errors: Error[] = [];
      for (const p of [laptopA, phoneA, phoneB]) {
        p.on("pageerror", (err) => errors.push(err));
      }

      await Promise.all([
        laptopA.goto(`${baseUrl}/account`),
        phoneA.goto(`${baseUrl}/account`),
        phoneB.goto(`${baseUrl}/account`),
      ]);

      await expect(laptopA.locator("#tour-account-pair").getByText("Menunggu Pasangan")).toBeVisible({ timeout: 10000 });
      await expect(phoneA.locator("#tour-account-pair").getByText("Menunggu Pasangan")).toBeVisible({ timeout: 10000 });
      await expect(phoneB.locator("#tour-account-pair").getByText("Menunggu Pasangan")).toBeVisible({ timeout: 10000 });

      // Assert zero infinite fetch loop on Laptop A over 4.5s (poll interval is 3s on /account)
      const countStart = laptopASyncGets;
      await laptopA.waitForTimeout(4500);
      expect(
        laptopASyncGets - countStart,
        `Expected <= 4 GET /api/wedding/sync calls in 4.5s, got ${laptopASyncGets - countStart}`
      ).toBeLessThanOrEqual(4);

      // Partner B pairs with Partner A's invite code -> preview modal opens with "Isi Terbanyak"
      await phoneB.locator("#partner-code-input").fill(inviteCodeA);
      await phoneB.getByRole("button", { name: "Sinkronkan" }).click();

      const dialog = phoneB.getByRole("dialog");
      await expect(dialog).toBeVisible({ timeout: 10000 });
      await expect(dialog.getByText("Isi Terbanyak", { exact: true })).toBeVisible();
      await dialog.getByRole("button", { name: /Hubungkan & Terapkan Pilihan/i }).click();

      // Dismiss pair success alert modal
      await expect(phoneB.getByRole("button", { name: "Selesai" })).toBeVisible({ timeout: 10000 });
      await phoneB.getByRole("button", { name: "Selesai" }).click();

      // HP B shows connected state + Partner A + Surabaya
      await expect(phoneB.locator("#tour-account-pair").getByText("Saling Terhubung")).toBeVisible({ timeout: 10000 });
      await expect(phoneB.locator("#account-city")).toHaveValue("Surabaya");

      // WITHOUT RELOAD: Laptop A and Phone A automatically detect Partner B!
      await expect(laptopA.locator("#tour-account-pair").getByText("Saling Terhubung")).toBeVisible({ timeout: 10000 });
      await expect(laptopA.locator("#tour-account-pair").getByText("Dina E2E")).toBeVisible();
      await expect(laptopA.locator("#account-city")).toHaveValue("Surabaya");
      await expect(laptopA.locator('[data-nav-chrome="desktop-sidebar"]').getByText("Aktif", { exact: true })).toBeVisible();

      await expect(phoneA.locator("#tour-account-pair").getByText("Saling Terhubung")).toBeVisible({ timeout: 10000 });
      await expect(phoneA.locator("#tour-account-pair").getByText("Dina E2E")).toBeVisible();

      // Assert 0 horizontal overflow on mobile & desktop /account
      for (const p of [laptopA, phoneB]) {
        const overflow = await p.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow).toBeLessThanOrEqual(0);
      }

      // Partner B unpairs -> dismiss success alert -> HP B immediately disconnects, Laptop A & Phone A auto-detect
      await phoneB.getByRole("button", { name: "Putuskan" }).click();
      await phoneB.getByRole("button", { name: "Ya, Batalkan" }).click();
      await expect(phoneB.getByRole("button", { name: "Selesai" })).toBeVisible({ timeout: 10000 });
      await phoneB.getByRole("button", { name: "Selesai" }).click();

      await expect(phoneB.locator("#tour-account-pair").getByText("Menunggu Pasangan")).toBeVisible({ timeout: 10000 });
      await expect(laptopA.locator("#tour-account-pair").getByText("Menunggu Pasangan")).toBeVisible({ timeout: 10000 });
      await expect(phoneA.locator("#tour-account-pair").getByText("Menunggu Pasangan")).toBeVisible({ timeout: 10000 });

      expect(errors).toHaveLength(0);
    } finally {
      await Promise.all([ctxLaptopA.close(), ctxPhoneA.close(), ctxPhoneB.close()]);
    }
  });
});
