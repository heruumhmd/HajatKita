import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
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
    acceptDownloads: true,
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

function attachRuntimeGuards(page: Page, label: string) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("pageerror", (err) => pageErrors.push(`[${label}] ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(`[${label}] ${msg.text()}`);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`[${label}] ${res.status()} ${res.request().method()} ${res.url()}`);
    }
  });

  return () => {
    expect(pageErrors, `Uncaught pageerrors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(serverErrors, `HTTP 5xx errors: ${serverErrors.join("; ")}`).toEqual([]);
  };
}

async function waitForSyncPostOk(page: Page, trigger: () => Promise<void>) {
  const [res] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.url().includes("/api/wedding/sync") &&
        r.request().method() === "POST" &&
        r.status() === 200,
      { timeout: 15000 }
    ),
    trigger(),
  ]);
  expect(res.status()).toBe(200);
}

async function waitForSyncGetOk(page: Page, action: () => Promise<unknown>) {
  const [res] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes("/api/wedding/sync") && r.request().method() === "GET",
      { timeout: 15000 }
    ),
    action(),
  ]);
  expect([200, 304]).toContain(res.status());
}

test.describe("E2E: 2-User Multi-Device CRUD, Focus-Steal, RSVP Privacy & Responsiveness", () => {
  test("2 paired users across 3 devices: real typing, CRUD, reload sync, activity filter, RSVP guard", async ({
    browser,
  }) => {
    const suffix = Date.now();
    const emailA = `mu-a-${suffix}@example.test`;
    const emailB = `mu-b-${suffix}@example.test`;
    const slug = `mu-couple-${suffix}`;

    const ctxA1 = await createAuthContext(browser, {
      email: emailA,
      name: "Raka Multi",
      width: 1280,
      height: 800,
    });
    const ctxA2 = await createAuthContext(browser, {
      email: emailA,
      name: "Raka Multi",
      width: 390,
      height: 844,
    });
    const ctxB = await createAuthContext(browser, {
      email: emailB,
      name: "Dina Multi",
      width: 847,
      height: 900,
    });
    const ctxPub = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const pageA1 = await ctxA1.newPage();
    const pageA2 = await ctxA2.newPage();
    const pageB = await ctxB.newPage();
    const pagePub = await ctxPub.newPage();

    const assertA1 = attachRuntimeGuards(pageA1, "A-Laptop");
    const assertA2 = attachRuntimeGuards(pageA2, "A-Phone");
    const assertB = attachRuntimeGuards(pageB, "B-Tablet");
    const assertPub = attachRuntimeGuards(pagePub, "Public");

    try {
      // 1. Concurrent cold start on all 3 devices
      await Promise.all([
        waitForSyncGetOk(pageA1, () => pageA1.goto("/account")),
        waitForSyncGetOk(pageA2, () => pageA2.goto("/account")),
        waitForSyncGetOk(pageB, () => pageB.goto("/account")),
      ]);

      // 2. Account profile setup & unsaved slug guard
      await pageA1.getByLabel("Nama Lengkap Calon Suami *").fill("Raka Multi");
      await pageA1.getByLabel("Nama Lengkap Calon Istri *").fill("Dina Multi");
      await pageA1.getByLabel("Tanggal Acara *").fill("2027-08-15");
      await pageA1.getByLabel("Kota Acara *").fill("Bandung");
      await pageA1.getByLabel("Target Budget (Rp) *").fill("120000000");
      await pageA1.getByLabel("Slug Tautan Publik *").fill(slug);
      await expect(pageA1.getByText(/belum disimpan/i)).toBeVisible();
      await expect(pageA1.getByRole("link", { name: "Buka Undangan" })).toHaveCount(0);

      await waitForSyncPostOk(pageA1, () =>
        pageA1.getByRole("button", { name: "Simpan Profil Pernikahan" }).click()
      );
      await expect(pageA1.getByRole("link", { name: "Buka Undangan" })).toBeVisible();

      await waitForSyncGetOk(pageA1, () => pageA1.reload());
      const inviteCode = (
        await pageA1.locator("#tour-account-pair").getByText(/^HAJAT-/).textContent()
      )?.trim();
      expect(inviteCode).toMatch(/^HAJAT-/);

      // Pair User B (Tablet) with User A
      await pageB.locator("#partner-code-input").fill(inviteCode!);
      await pageB.getByRole("button", { name: "Sinkronkan" }).click();
      await expect(pageB.getByRole("button", { name: "Selesai" })).toBeVisible({ timeout: 10000 });
      await pageB.getByRole("button", { name: "Selesai" }).click();

      await expect(pageA1.locator("#tour-account-pair").getByText("Saling Terhubung")).toBeVisible({
        timeout: 10000,
      });
      await expect(pageA2.locator("#tour-account-pair").getByText("Saling Terhubung")).toBeVisible({
        timeout: 10000,
      });
      await expect(pageB.locator("#tour-account-pair").getByText("Saling Terhubung")).toBeVisible({
        timeout: 10000,
      });

      // 3. ProfileModal real keyboard.type() (zero focus-steal) + persistence
      await pageA1.getByRole("button", { name: /Raka/i }).first().click();
      const profileDialog = pageA1.getByRole("dialog");
      await expect(profileDialog).toBeVisible();
      const nickInput = profileDialog.getByLabel("Nama Panggilan");
      await nickInput.fill("");
      await nickInput.click();
      await pageA1.keyboard.type("MasRaka");
      await expect(nickInput).toHaveValue("MasRaka");
      await waitForSyncPostOk(pageA1, () =>
        profileDialog.getByRole("button", { name: "Simpan Profil" }).click()
      );
      await waitForSyncGetOk(pageA1, () => pageA1.reload());
      await expect(pageA1.getByRole("button", { name: /MasRaka/i }).first()).toBeVisible();

      // 4. Budget + SavingDonutCard (zero duplicate label & zero CSP worker error) + Overbudget footer
      await waitForSyncGetOk(pageA1, () => pageA1.goto("/budget"));
      await pageA1.getByRole("button", { name: "Catat Setoran" }).click();
      const donutDlg = pageA1.getByRole("dialog");
      await donutDlg.getByLabel("Sumber Kontribusi").selectOption("Tabungan Bersama");
      await donutDlg.getByLabel("Nominal (Rp)").fill("5000000");
      await waitForSyncPostOk(pageA1, () =>
        donutDlg.getByRole("button", { name: "Simpan Setoran" }).click()
      );
      await expect(pageA1.getByText("Tabungan Tabungan Bersama")).toHaveCount(0);
      await expect(pageA1.getByText("Tabungan Bersama").first()).toBeVisible();

      await pageA1.getByRole("button", { name: "Tambah Pos Anggaran" }).click();
      let bDlg = pageA1.getByRole("dialog");
      await bDlg.getByLabel("Nama Pos Kebutuhan *").click();
      await pageA1.keyboard.type("Gedung");
      await bDlg.getByLabel("Alokasi (Rp) *").fill("10000000");
      await bDlg.getByLabel("Telah Dibayar (Rp)").fill("15000000");
      await waitForSyncPostOk(pageA1, () =>
        bDlg.getByRole("button", { name: "Tambah Pos", exact: true }).click()
      );

      await pageA1.getByRole("button", { name: "Tambah Pos Anggaran" }).click();
      bDlg = pageA1.getByRole("dialog");
      await bDlg.getByLabel("Nama Pos Kebutuhan *").click();
      await pageA1.keyboard.type("Dekorasi");
      await bDlg.getByLabel("Alokasi (Rp) *").fill("10000000");
      await bDlg.getByLabel("Telah Dibayar (Rp)").fill("0");
      await waitForSyncPostOk(pageA1, () =>
        bDlg.getByRole("button", { name: "Tambah Pos", exact: true }).click()
      );

      await expect(pageA1.locator("tfoot")).toContainText("Rp 5.000.000");

      // User B deletes Dekorasi -> User A reload confirms zero resurrection
      await waitForSyncGetOk(pageB, () => pageB.goto("/budget"));
      const dekCard = pageB.locator("div").filter({ hasText: /^Dekorasi/ }).first();
      await dekCard.getByRole("button", { name: "Hapus" }).click();
      await waitForSyncPostOk(pageB, () =>
        pageB.getByRole("button", { name: "Ya, Hapus" }).click()
      );
      await waitForSyncGetOk(pageA1, () => pageA1.reload());
      await expect(pageA1.getByRole("cell", { name: "Dekorasi", exact: true })).toHaveCount(0);

      // 5. Vendors: lowering paid contract below paid total is blocked
      await waitForSyncGetOk(pageA1, () => pageA1.goto("/vendors"));
      await pageA1.getByRole("button", { name: "Tambah Vendor", exact: true }).click();
      let vDlg = pageA1.getByRole("dialog");
      await vDlg.getByLabel(/Nama Vendor/i).fill("WO Multi");
      await vDlg.getByLabel(/Nilai Kontrak/i).fill("10000000");
      await waitForSyncPostOk(pageA1, () =>
        vDlg.getByRole("button", { name: "Simpan Vendor" }).click()
      );
      for (let i = 0; i < 3; i++) {
        await waitForSyncPostOk(pageA1, () =>
          pageA1.getByRole("button", { name: /Tandai/i }).first().click()
        );
      }
      await pageA1.getByRole("button", { name: /Edit kontrak WO Multi/i }).click();
      vDlg = pageA1.getByRole("dialog");
      await vDlg.getByLabel(/Nilai Kontrak/i).fill("5000000");
      await vDlg.getByRole("button", { name: "Simpan Perubahan" }).click();
      await expect(vDlg).toBeVisible();
      await expect(pageA1.getByText(/lebih kecil dari total termin/i)).toBeVisible();
      await vDlg.getByRole("button", { name: "Tutup dialog" }).click();

      // 6. Guests + Public RSVP non-overwrite guard + Activity log filter
      await waitForSyncGetOk(pageA1, () => pageA1.goto("/guests"));
      await pageA1.getByRole("button", { name: "Tambah Tamu", exact: true }).click();
      const gDlg = pageA1.getByRole("dialog");
      await gDlg.getByLabel("Nama Lengkap / Gelar *").click();
      await pageA1.keyboard.type("Tante Rahasia");
      await gDlg.getByLabel("Nomor WhatsApp / HP").fill("081200001111");
      await waitForSyncPostOk(pageA1, () =>
        gDlg.getByRole("button", { name: "Tambah Tamu", exact: true }).click()
      );

      await pageA1.getByRole("button", { name: "Kuota 4 Pilar" }).click();
      await waitForSyncPostOk(pageA1, () =>
        pageA1.getByLabel("Kapasitas Venue (Pax)").fill("650")
      );

      await pagePub.goto(`/invitation/${slug}`);
      await pagePub.getByLabel("Nama Lengkap").fill("Tante Rahasia");
      await pagePub.getByText("Berhalangan", { exact: true }).click();
      await pagePub.getByLabel(/Ucapan & Doa/i).fill("Maaf berhalangan hadir");
      await waitForSyncPostOk(pagePub, () =>
        pagePub.getByRole("button", { name: "Kirim Konfirmasi" }).click()
      );

      await waitForSyncGetOk(pageA1, () => pageA1.goto("/guests"));
      const hostRow = pageA1.locator("tr").filter({ hasText: "081200001111" }).first();
      await expect(hostRow).toContainText("Menunggu");

      await waitForSyncGetOk(pageA1, () => pageA1.goto("/activity"));
      await expect(pageA1.getByText(/0 Pax/i)).toHaveCount(0);
      await pageA1.getByLabel("Filter berdasarkan modul").selectOption("LIFE_SAVINGS");
      await expect(pageA1.locator("article").filter({ hasText: "BUDGET" })).toHaveCount(0);

      assertA1();
      assertA2();
      assertB();
      assertPub();
    } finally {
      await Promise.all([ctxA1.close(), ctxA2.close(), ctxB.close(), ctxPub.close()]);
    }
  });

  test("Guest mode hydration, quota simulation, calculators, SpotlightTour & responsive pill wrapping", async ({
    browser,
  }) => {
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const tabletCtx = await browser.newContext({ viewport: { width: 847, height: 900 } });
    const mPage = await mobileCtx.newPage();
    const tPage = await tabletCtx.newPage();

    const assertMobile = attachRuntimeGuards(mPage, "Guest-Mobile");
    const assertTablet = attachRuntimeGuards(tPage, "Guest-Tablet");

    try {
      // Landing mobile tabs zero truncation + zero overflow
      await mPage.goto("/");
      const overflowLanding = await mPage.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflowLanding).toBeLessThanOrEqual(0);
      const tabTruncated = await mPage.evaluate(() =>
        Array.from(document.querySelectorAll('[role="tab"]'))
          .map((t) => {
            const el = t.querySelector("span") || t;
            return { text: t.textContent?.trim(), sw: el.scrollWidth, cw: el.clientWidth };
          })
          .filter((x) => x.sw > x.cw + 1)
      );
      expect(tabTruncated).toEqual([]);

      // Enter Guest Workspace -> reload -> zero React Hydration #418
      await mPage.getByRole("button", { name: "Coba Mode Tamu" }).click();
      await expect(mPage.getByText(/Mode Tamu/i).first()).toBeVisible();
      await mPage.reload();
      await expect(mPage.getByText(/Mode Tamu/i).first()).toBeVisible();

      // Closed mobile drawer must be hidden and aria-hidden="true"
      const drawerState = await mPage.evaluate(() => {
        const drawer = document.querySelector('[data-nav-chrome="mobile-drawer"]');
        if (!drawer) return null;
        return {
          ariaHidden: drawer.getAttribute("aria-hidden"),
          visibility: window.getComputedStyle(drawer).visibility,
        };
      });
      expect(drawerState).toEqual({ ariaHidden: "true", visibility: "hidden" });

      // Guest Mode /guests?tab=QUOTA allows editing without login popup
      await mPage.goto("/guests?tab=QUOTA");
      const firstQuota = mPage.getByRole("spinbutton").first();
      await firstQuota.fill("200");
      await expect(firstQuota).toHaveValue("200");
      await expect(mPage.getByRole("dialog")).toHaveCount(0);

      // Guest Mode /account disables copy/share buttons when invite code is empty
      await mPage.goto("/account");
      await expect(mPage.getByRole("button", { name: "Salin Kode Pasangan" })).toBeDisabled();
      await expect(mPage.getByRole("button", { name: "Salin Link" })).toBeDisabled();
      await expect(mPage.getByRole("button", { name: "Kirim WA" })).toBeDisabled();

      // Tablet 847px /savings & /seserahan pill bars wrap with zero horizontal clipping
      await tPage.goto("/savings");
      const savingsOverflow = await tPage.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(savingsOverflow).toBeLessThanOrEqual(0);

      // Calculators edge cases
      await tPage.getByRole("button", { name: /Buka Kalkulator/i }).click();
      await tPage.getByRole("button", { name: "Porsi Haji" }).click();
      await tPage.getByLabel(/Jumlah Jamaah/i).fill("0");
      await expect(tPage.locator("main")).toContainText("Rp 25.000.000");

      await tPage.getByRole("button", { name: "Dana Darurat" }).click();
      await tPage.getByLabel(/Pengeluaran Rutin/i).fill("-5000000");
      await expect(tPage.locator("main")).not.toContainText("-Rp");

      // SpotlightTour keyboard nav & skip without completion toast
      await tPage.getByRole("button", { name: "Panduan Fitur Halaman Ini" }).click();
      await expect(tPage.getByRole("dialog")).toBeVisible();
      await tPage.keyboard.press("Escape");
      await expect(tPage.getByRole("dialog")).toBeHidden();
      await expect(tPage.getByText(/Panduan selesai/i)).toHaveCount(0);

      await tPage.goto("/seserahan");
      const seserahanOverflow = await tPage.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(seserahanOverflow).toBeLessThanOrEqual(0);

      assertMobile();
      assertTablet();
    } finally {
      await Promise.all([mobileCtx.close(), tabletCtx.close()]);
    }
  });
});
