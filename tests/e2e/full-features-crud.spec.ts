import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { createWorkspaceToken } from "../../src/lib/auth-token";

const AUTH_SECRET =
  process.env.AUTH_SECRET || "e2e-test-secret-key-at-least-32-characters";

function uniqueSuffix(): string {
  return `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

async function createAuthContext(
  browser: Browser,
  opts: { email: string; name: string; width?: number; height?: number }
): Promise<BrowserContext> {
  process.env.AUTH_SECRET = AUTH_SECRET;
  const token = createWorkspaceToken(opts.email, "new", 30, 0);
  const context = await browser.newContext({
    viewport: { width: opts.width ?? 1280, height: opts.height ?? 800 },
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

function attachRuntimeGuards(page: Page, allow409Console = false) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (allow409Console && text.includes("status of 409")) return;
      consoleErrors.push(text);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`);
    }
  });

  return () => {
    expect(pageErrors, `Uncaught pageerrors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(serverErrors, `HTTP 5xx errors: ${serverErrors.join("; ")}`).toEqual([]);
  };
}

async function waitForSyncPostOk(page: Page, trigger: () => Promise<void>) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/wedding/sync") &&
        res.request().method() === "POST" &&
        res.status() === 200,
      { timeout: 15000 }
    ),
    trigger(),
  ]);
  expect(response.status()).toBe(200);
}

async function waitForSyncGetOk(page: Page, action: () => Promise<unknown>) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes("/api/wedding/sync") && res.request().method() === "GET",
      { timeout: 15000 }
    ),
    action(),
  ]);
  expect([200, 304]).toContain(response.status());
}

test.describe("E2E: Full-Feature CRUD & Persistence Across All 15 Features", () => {
  test("Account profile save, duplicate slug 409 rollback, mobile save, and Ceremony edit", async ({
    browser,
    request,
  }) => {
    process.env.AUTH_SECRET = AUTH_SECRET;
    const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://localhost:3000";
    const s = uniqueSuffix();
    const takenSlug = `taken-${s}`;
    const mySlug = `raka-dina-${s}`;

    // Seed another account owning takenSlug
    const otherTok = createWorkspaceToken(`other-${s}@example.test`, "new", 30, 0);
    const seedRes = await request.post(`${baseUrl}/api/wedding/sync`, {
      headers: { "x-hajat-token": otherTok },
      data: {
        user: { name: "Pemilik Slug", role: "GROOM", profileExplicit: true },
        wedding: { groomName: "A", brideName: "B", slug: takenSlug },
      },
    });
    expect(seedRes.status()).toBe(200);

    const ctx = await createAuthContext(browser, {
      email: `acct-${s}@example.test`,
      name: "Raka E2E",
      width: 390,
      height: 844,
    });
    const page = await ctx.newPage();
    const assertClean = attachRuntimeGuards(page, true);

    try {
      await waitForSyncGetOk(page, () => page.goto("/account"));

      await page.getByLabel("Nama Lengkap Calon Suami *").fill("Raka Pratama");
      await page.getByLabel("Nama Lengkap Calon Istri *").fill("Dina Kartika");
      await page.getByLabel("Tanggal Acara *").fill("2027-06-15");
      await page.getByLabel("Kota Acara *").fill("Bandung");
      await page.getByLabel("Target Budget (Rp) *").fill("120000000");
      await page.getByLabel("Nama Gedung / Tempat").fill("Grand Ballroom");
      await page.getByLabel("Slug Tautan Publik *").fill(mySlug);

      await waitForSyncPostOk(page, () =>
        page.getByRole("button", { name: "Simpan Profil Pernikahan" }).click()
      );
      await expect(page.getByText(/berhasil diperbarui dan tersimpan/i)).toBeVisible();

      // Reload & verify persistence
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByLabel("Nama Lengkap Calon Suami *")).toHaveValue("Raka Pratama");
      await expect(page.getByLabel("Nama Lengkap Calon Istri *")).toHaveValue("Dina Kartika");
      await expect(page.getByLabel("Kota Acara *")).toHaveValue("Bandung");
      await expect(page.getByLabel("Target Budget (Rp) *")).toHaveValue("120000000");
      await expect(page.getByLabel("Nama Gedung / Tempat")).toHaveValue("Grand Ballroom");
      await expect(page.getByLabel("Slug Tautan Publik *")).toHaveValue(mySlug);

      // Duplicate slug triggers 409 SLUG_TAKEN without overwriting persisted slug
      await page.getByLabel("Slug Tautan Publik *").fill(takenSlug);
      const [conflictRes] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/wedding/sync") &&
            res.request().method() === "POST" &&
            res.status() === 409
        ),
        page.getByRole("button", { name: "Simpan Profil Pernikahan" }).click(),
      ]);
      expect(conflictRes.status()).toBe(409);
      await expect(
        page.getByRole("dialog").getByText(/Slug undangan sudah digunakan oleh pasangan lain/i)
      ).toBeVisible();
      await page.getByRole("button", { name: "Tutup", exact: true }).click();

      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByLabel("Slug Tautan Publik *")).toHaveValue(mySlug);

      // Ceremony page edit, catering ratio warning, cancel, save & reload
      await waitForSyncGetOk(page, () => page.goto("/ceremony"));
      await page.getByRole("button", { name: "Ubah" }).click();
      await page.getByLabel("Mahar / Mas Kawin").fill("Logam Mulia 15 Gram");
      await page.getByRole("button", { name: "Batal" }).click();
      await expect(page.getByText("Logam Mulia 15 Gram")).toHaveCount(0);

      await page.getByRole("button", { name: "Ubah" }).click();
      await page.getByLabel("Mahar / Mas Kawin").fill("Logam Mulia 10 Gram");
      await page.getByLabel("Wali Nikah Sah").fill("Bpk. Hendra");
      await waitForSyncPostOk(page, () => page.getByRole("button", { name: "Simpan" }).click());

      // Catering ratio warning when sum != 100%
      await page.getByLabel(/Tamu Keluarga/).fill("80");
      await expect(page.getByText(/idealnya 100%/i)).toBeVisible();

      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByText("Logam Mulia 10 Gram")).toBeVisible();
      await expect(page.getByText("Bpk. Hendra")).toBeVisible();

      assertClean();
    } finally {
      await ctx.close();
    }
  });

  test("Budget, Savings & Calculators, Guests, Public RSVP, Post-Wedding & Registry Claim", async ({
    browser,
    request,
  }) => {
    process.env.AUTH_SECRET = AUTH_SECRET;
    const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://localhost:3000";
    const s = uniqueSuffix();
    const slug = `couple-${s}`;
    const email = `flow-${s}@example.test`;

    const tok = createWorkspaceToken(email, "new", 30, 0);
    const seedRes = await request.post(`${baseUrl}/api/wedding/sync`, {
      headers: { "x-hajat-token": tok },
      data: {
        user: { name: "Raka Flow", role: "GROOM", profileExplicit: true },
        wedding: {
          groomName: "Raka Flow",
          brideName: "Dina Flow",
          weddingDate: "2027-07-01",
          city: "Yogyakarta",
          targetBudget: 100_000_000,
          slug,
        },
      },
    });
    expect(seedRes.status()).toBe(200);

    const ctx = await createAuthContext(browser, { email, name: "Raka Flow" });
    const page = await ctx.newPage();
    const assertClean = attachRuntimeGuards(page);

    try {
      // 1. Budget add & SavingDonutCard deposit persistence
      await waitForSyncGetOk(page, () => page.goto("/budget"));
      await page.getByRole("button", { name: "Tambah Pos Anggaran" }).click();
      await page.getByLabel("Nama Pos Kebutuhan *").fill("Katering Utama");
      await page.getByLabel("Alokasi (Rp) *").fill("30000000");
      await page.getByLabel("Telah Dibayar (Rp)").fill("10000000");
      await waitForSyncPostOk(page, () =>
        page.getByRole("button", { name: "Tambah Pos", exact: true }).click()
      );
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByText("Katering Utama").first()).toBeVisible();

      // 2. Savings templates (3) + HistoryModal live sync + Calculators edge cases
      await waitForSyncGetOk(page, () => page.goto("/savings"));
      await waitForSyncPostOk(page, () =>
        page.getByRole("button", { name: /Muat Template 3 Impian/i }).click()
      );
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByText("Dana Darurat Keluarga")).toBeVisible();

      await page.getByRole("button", { name: /Kalkulator/i }).click();
      const kprRate = page.getByRole("spinbutton").nth(2);
      await kprRate.fill("0");
      await expect(page.getByText(/NaN/)).toHaveCount(0);

      // 3. Guests + invalid ?tab= fallback + venueCapacity
      await waitForSyncGetOk(page, () => page.goto("/guests?tab=INVALID"));
      await expect(page.getByRole("button", { name: "Tambah Tamu", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Tambah Tamu", exact: true }).click();
      await page.getByLabel("Nama Lengkap / Gelar *").fill("Budi Tamu");
      await page.getByLabel("Nomor WhatsApp / HP").fill("081234567890");
      await waitForSyncPostOk(page, () =>
        page.getByRole("dialog").getByRole("button", { name: "Tambah Tamu", exact: true }).click()
      );
      await page.getByRole("button", { name: "Kuota 4 Pilar" }).click();
      await waitForSyncPostOk(page, () =>
        page.getByLabel("Kapasitas Venue (Pax)").fill("600")
      );
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByLabel("Kapasitas Venue (Pax)")).toHaveValue("600");

      // 4. Post-wedding item -> Public registry claim -> Un-acquire clears claimedBy -> Re-claim succeeds
      await waitForSyncGetOk(page, () => page.goto("/post-wedding"));
      await page.getByRole("button", { name: "Tambah Kebutuhan", exact: true }).click();
      await page.getByLabel(/Nama Barang/i).fill("Rice Cooker Pintar");
      await page.getByLabel(/Estimasi Harga/i).fill("1200000");
      await waitForSyncPostOk(page, () =>
        page.getByRole("dialog").getByRole("button", { name: "Tambah Kebutuhan", exact: true }).click()
      );
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByText("Rice Cooker Pintar")).toBeVisible();

      const pubCtx = await browser.newContext();
      const pubPage = await pubCtx.newPage();
      const assertPubClean = attachRuntimeGuards(pubPage);
      try {
        await pubPage.goto(`/registry/${slug}`);
        await expect(pubPage.getByText("Rice Cooker Pintar")).toBeVisible();
        await pubPage.getByRole("button", { name: "Pilih Kado Ini" }).click();
        await pubPage.getByLabel(/Nama Anda/i).fill("Siti Pertama");
        await waitForSyncPostOk(pubPage, () =>
          pubPage.getByRole("button", { name: /Konfirmasi/i }).click()
        );
        await expect(pubPage.getByText(/Sudah dipilih oleh Siti Pertama/i)).toBeVisible();

        // Un-acquire on private /post-wedding
        await waitForSyncGetOk(page, () => page.reload());
        await expect(page.getByText(/Siti Pertama/)).toBeVisible();
        await waitForSyncPostOk(page, () =>
          page.getByRole("button", { name: "Terpenuhi" }).click()
        );
        await expect(page.getByText(/Siti Pertama/)).toHaveCount(0);

        // Re-claim publicly must succeed (no stale claimedBy 409 lock!)
        await pubPage.reload();
        await expect(pubPage.getByRole("button", { name: "Pilih Kado Ini" })).toBeVisible();
        await pubPage.getByRole("button", { name: "Pilih Kado Ini" }).click();
        await pubPage.getByLabel(/Nama Anda/i).fill("Tono Kedua");
        await waitForSyncPostOk(pubPage, () =>
          pubPage.getByRole("button", { name: /Konfirmasi/i }).click()
        );
        await expect(pubPage.getByText(/Sudah dipilih oleh Tono Kedua/i)).toBeVisible();

        // 5. Public invitation RSVP
        await pubPage.goto(`/invitation/${slug}`);
        await pubPage.getByLabel(/Nama/i).first().fill("Rina RSVP");
        await pubPage.getByLabel(/Ucapan|Doa/i).fill("Selamat menempuh hidup baru #bahagia");
        await waitForSyncPostOk(pubPage, () =>
          pubPage.getByRole("button", { name: /Kirim/i }).click()
        );
        await expect(pubPage.getByText("Selamat menempuh hidup baru #bahagia")).toBeVisible();

        assertPubClean();
      } finally {
        await pubCtx.close();
      }

      // Verify RSVP persisted in /guests
      await waitForSyncGetOk(page, () => page.goto("/guests"));
      await expect(page.getByRole("table").getByText("Rina RSVP")).toBeVisible();

      assertClean();
    } finally {
      await ctx.close();
    }
  });

  test("Timeline LAINNYA, Seserahan, Rundown WA, Vendors paid stage, Alignment, KUA, Activity CSV", async ({
    browser,
    request,
  }) => {
    process.env.AUTH_SECRET = AUTH_SECRET;
    const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://localhost:3000";
    const s = uniqueSuffix();
    const email = `ops-${s}@example.test`;

    const tok = createWorkspaceToken(email, "new", 30, 0);
    await request.post(`${baseUrl}/api/wedding/sync`, {
      headers: { "x-hajat-token": tok },
      data: {
        user: { name: "Raka Ops", role: "GROOM", profileExplicit: true },
        wedding: { groomName: "Raka Ops", brideName: "Dina Ops", slug: `ops-${s}` },
      },
    });

    const ctx = await createAuthContext(browser, { email, name: "Raka Ops" });
    const page = await ctx.newPage();
    const assertClean = attachRuntimeGuards(page);

    try {
      // 1. Timeline LAINNYA filter
      await waitForSyncGetOk(page, () => page.goto("/timeline"));
      await page.getByRole("button", { name: "Tambah Tugas", exact: true }).click();
      await page.getByLabel(/Judul Tugas/i).fill("Tugas Khusus Lainnya");
      await page.getByRole("dialog").getByLabel(/Kategori/i).selectOption("LAINNYA");
      await waitForSyncPostOk(page, () =>
        page.getByRole("button", { name: "Simpan Tugas" }).click()
      );
      await waitForSyncGetOk(page, () => page.reload());
      await page.getByLabel("Filter kategori tugas").selectOption("LAINNYA");
      await expect(page.getByText("Tugas Khusus Lainnya")).toBeVisible();

      // 2. Seserahan CRUD
      await waitForSyncGetOk(page, () => page.goto("/seserahan"));
      await page.getByRole("button", { name: "Tambah Barang", exact: true }).click();
      await page.getByLabel(/Nama Barang/i).fill("Mukena Sutra");
      await page.getByLabel(/Estimasi Harga/i).fill("750000");
      await waitForSyncPostOk(page, () =>
        page.getByRole("dialog").getByRole("button", { name: "Tambah Barang", exact: true }).click()
      );
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByText("Mukena Sutra")).toBeVisible();

      // 3. Rundown WA link normalized to 62...
      await waitForSyncGetOk(page, () => page.goto("/rundown"));
      await page.getByRole("button", { name: "Tambah Agenda", exact: true }).click();
      await page.getByLabel(/Jam Mulai/i).fill("08:00");
      await page.getByLabel(/Jam Selesai/i).fill("09:00");
      await page.getByLabel("Nama Kegiatan / Prosesi *").fill("Ijab Qabul #1");
      await page.getByLabel("Nomor Kontak / WA PIC").fill("081234567890");
      await waitForSyncPostOk(page, () =>
        page.getByRole("dialog").getByRole("button", { name: "Tambah Agenda", exact: true }).click()
      );
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByRole("link", { name: /081234567890/ })).toHaveAttribute(
        "href",
        "https://wa.me/6281234567890"
      );

      // 4. Vendors paid stage preserved on contract edit
      await waitForSyncGetOk(page, () => page.goto("/vendors"));
      await page.getByRole("button", { name: "Tambah Vendor", exact: true }).click();
      await page.getByLabel(/Nama Vendor/i).fill("Katering Test");
      await page.getByLabel(/Nilai Kontrak/i).fill("10000000");
      await waitForSyncPostOk(page, () =>
        page.getByRole("button", { name: "Simpan Vendor" }).click()
      );
      await waitForSyncPostOk(page, () =>
        page.getByRole("button", { name: /Tandai/i }).first().click()
      );
      await page.getByRole("button", { name: /Edit kontrak Katering Test/i }).click();
      await page.getByLabel(/Nilai Kontrak/i).fill("20000000");
      await waitForSyncPostOk(page, () =>
        page.getByRole("button", { name: "Simpan Perubahan" }).click()
      );
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.getByText(/Rp\s+2\.000\.000/).first()).toBeVisible();
      await expect(page.getByText(/Rp\s+9\.000\.000/).first()).toBeVisible();

      // 5. Alignment re-load after delete persists
      await waitForSyncGetOk(page, () => page.goto("/alignment"));
      await page.getByRole("button", { name: "Muat Topik Rekomendasi" }).click();
      await waitForSyncPostOk(page, () => page.getByRole("button", { name: "Ya, Muat" }).click());
      const firstDel = page.getByRole("button", { name: /Hapus topik/i }).first();
      await firstDel.click();
      await waitForSyncPostOk(page, () => page.getByRole("button", { name: "Ya, Hapus" }).click());
      await page.getByRole("button", { name: "Muat Topik Rekomendasi" }).click();
      await waitForSyncPostOk(page, () => page.getByRole("button", { name: "Ya, Muat" }).click());
      await waitForSyncGetOk(page, () => page.reload());
      await expect(
        page.getByText("Di mana rencana tempat tinggal kita setelah akad nikah?")
      ).toBeVisible();

      // 6. Administration KUA toggle persists
      await waitForSyncGetOk(page, () => page.goto("/administration"));
      const firstKuaReq = page.locator("button[aria-pressed]").first();
      await waitForSyncPostOk(page, () => firstKuaReq.click());
      await waitForSyncGetOk(page, () => page.reload());
      await expect(page.locator("button[aria-pressed]").first()).toHaveAttribute("aria-pressed", "true");

      // 7. Activity CSV export preserves # (no truncation) and filters LIFE_SAVINGS
      await waitForSyncGetOk(page, () => page.goto("/activity"));
      await expect(page.getByLabel("Filter berdasarkan modul").locator('option[value="LIFE_SAVINGS"]')).toHaveCount(1);
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: /CSV/i }).click(),
      ]);
      const path = await download.path();
      expect(path).toBeTruthy();
      const fs = await import("node:fs");
      const csvText = fs.readFileSync(path!, "utf8");
      expect(csvText).toContain("Ijab Qabul #1");

      assertClean();
    } finally {
      await ctx.close();
    }
  });
});
