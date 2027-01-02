import { test, expect } from "@playwright/test";

// Minimal valid 1x1 PNG buffer
const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

test.describe("E2E: QR Guest Camera & Host Moments", () => {
  test("Host /moments renders QR standee SVG, Drive status panel, and no overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/moments");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: /Momen Tamu/i })).toBeVisible();
    await expect(page.getByRole("img", { name: /Kode QR menuju halaman kamera tamu/i })).toBeVisible();
    await expect(page.getByText(/19gTkLralcABCUF8tazlTnr5lGi0cInE3/)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("Guest /camera switches filters, uploads photo, persists across reload, and deletes to restore quota", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/camera");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByText(/Foto 0\/100/)).toBeVisible();
    await expect(page.getByText(/Video 0\/15/)).toBeVisible();

    // Verify filter selection works
    const portraBtn = page.getByRole("radio", { name: "Portra 400" });
    await portraBtn.click();
    await expect(portraBtn).toHaveAttribute("aria-checked", "true");

    const noirBtn = page.getByRole("radio", { name: "Ilford Noir" });
    await noirBtn.click();
    await expect(noirBtn).toHaveAttribute("aria-checked", "true");

    // Set guest name via modal
    await page.getByRole("button", { name: "Atur nama tamu" }).click();
    const nameDialog = page.getByRole("dialog");
    await expect(nameDialog).toBeVisible();
    await nameDialog.getByLabel("Nama Panggilan").fill("Budi");
    await nameDialog.getByRole("button", { name: "Simpan Nama" }).click();
    await expect(nameDialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Atur nama tamu" })).toContainText("Budi");

    // Upload a photo via gallery file input
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "test-moment.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });

    const reviewDialog = page.getByRole("dialog");
    await expect(reviewDialog).toBeVisible();
    await reviewDialog.getByRole("button", { name: "Simpan ke Google Drive" }).click();
    await expect(reviewDialog).toBeHidden();

    // Quota should increment to 1/100 and persist across reload
    await expect(page.getByText(/Foto 1\/100/)).toBeVisible();
    await page.reload();
    await page.waitForLoadState("domcontentloaded");
    await expect(page.getByText(/Foto 1\/100/)).toBeVisible();

    // Open Rol Saya and delete the uploaded photo
    await page.getByRole("button", { name: /Buka Rol Saya/i }).click();
    const rollDialog = page.getByRole("dialog");
    await expect(rollDialog).toBeVisible();
    await rollDialog.getByRole("button", { name: /Hapus/i }).first().click();

    // Confirm deletion inside AlertDialog
    await page.getByRole("button", { name: "Ya, Hapus" }).click();
    await expect(page.getByText(/Foto 0\/100/)).toBeVisible();
    await page.keyboard.press("Escape");

    // Upload a small video blob and delete it to restore video quota
    await fileInput.setInputFiles({
      name: "test-clip.webm",
      mimeType: "video/webm",
      buffer: Buffer.from("fake-webm-video-bytes"),
    });
    const vidReview = page.getByRole("dialog");
    await expect(vidReview).toBeVisible();
    await vidReview.getByRole("button", { name: "Simpan ke Google Drive" }).click();
    await expect(vidReview).toBeHidden();
    await expect(page.getByText(/Video 1\/15/)).toBeVisible();

    await page.getByRole("button", { name: /Buka Rol Saya/i }).click();
    const vidRoll = page.getByRole("dialog");
    await expect(vidRoll).toBeVisible();
    await vidRoll.getByRole("button", { name: /Hapus/i }).first().click();
    await page.getByRole("button", { name: "Ya, Hapus" }).click();
    await expect(page.getByText(/Video 0\/15/)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  const CAMERA_VIEWPORTS = [
    { width: 320, height: 568, label: "iPhone SE 1st" },
    { width: 360, height: 640, label: "Android compact" },
    { width: 375, height: 667, label: "iPhone SE 2/3" },
    { width: 390, height: 844, label: "iPhone 14/15" },
    { width: 412, height: 915, label: "Android large" },
    { width: 667, height: 375, label: "Mobile landscape small" },
    { width: 844, height: 390, label: "iPhone 14 landscape" },
    { width: 768, height: 1024, label: "iPad portrait" },
    { width: 1024, height: 768, label: "iPad landscape" },
    { width: 1280, height: 800, label: "Laptop" },
    { width: 1440, height: 900, label: "Desktop" },
  ];

  test("Guest /camera is 100% viewport-locked (zero vertical & horizontal scroll) across 11 devices", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await page.goto("/camera");
    await page.waitForLoadState("domcontentloaded");

    for (const vp of CAMERA_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(80);

      if (vp.label === "iPhone SE 1st" || vp.label === "iPhone 14 landscape") {
        await page.getByRole("radio", { name: "Portra 400" }).click();
      }

      const metrics = await page.evaluate(() => {
        const shutter = document.querySelector('button[aria-label="Ambil foto"]');
        const roll = document.querySelector('button[aria-label^="Buka Rol Saya"]');
        const galeri = document.querySelector('button[aria-label="Pilih foto atau video dari galeri"]');
        const switchCam = document.querySelector('button[aria-label="Ganti kamera depan atau belakang"]');
        const tanggal = document.querySelector('button[aria-label="Toggle cap waktu"]');
        const nama = document.querySelector('button[aria-label="Atur nama tamu"]');
        const h1 = document.querySelector("h1");
        const box = (el: Element | null) => {
          const r = el?.getBoundingClientRect();
          return r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height } : null;
        };
        return {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          shutter: box(shutter),
          roll: box(roll),
          galeri: box(galeri),
          switchCam: box(switchCam),
          tanggal: box(tanggal),
          nama: box(nama),
          h1: box(h1),
        };
      });

      const overlaps = (
        a: { top: number; bottom: number; left: number; right: number } | null,
        b: { top: number; bottom: number; left: number; right: number } | null
      ) => {
        if (!a || !b) return false;
        return a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      };

      expect(
        metrics.scrollWidth,
        `Horizontal overflow at ${vp.label} (${vp.width}x${vp.height})`
      ).toBeLessThanOrEqual(metrics.innerWidth);
      expect(
        metrics.scrollHeight,
        `Vertical scroll detected at ${vp.label} (${vp.width}x${vp.height}): ${metrics.scrollHeight} > ${metrics.innerHeight}`
      ).toBeLessThanOrEqual(metrics.innerHeight);

      expect(metrics.shutter, `Missing shutter at ${vp.label}`).not.toBeNull();
      expect(metrics.shutter!.bottom).toBeLessThanOrEqual(metrics.innerHeight + 1);
      expect(metrics.roll!.bottom).toBeLessThanOrEqual(metrics.innerHeight + 1);
      expect(metrics.galeri!.bottom).toBeLessThanOrEqual(metrics.innerHeight + 1);
      expect(metrics.switchCam!.bottom).toBeLessThanOrEqual(metrics.innerHeight + 1);
      expect(metrics.h1!.top).toBeGreaterThanOrEqual(0);

      // Strict pairwise zero-overlap checks across all camera controls
      expect(overlaps(metrics.shutter, metrics.galeri), `Shutter overlaps Galeri at ${vp.label}`).toBe(false);
      expect(overlaps(metrics.shutter, metrics.roll), `Shutter overlaps Rol at ${vp.label}`).toBe(false);
      expect(overlaps(metrics.shutter, metrics.switchCam), `Shutter overlaps Balik at ${vp.label}`).toBe(false);
      expect(overlaps(metrics.galeri, metrics.switchCam), `Galeri overlaps Balik at ${vp.label}`).toBe(false);
      expect(overlaps(metrics.tanggal, metrics.nama), `Tanggal overlaps Nama at ${vp.label}`).toBe(false);

      if (vp.label === "Android compact" || vp.label === "iPhone 14/15") {
        expect(metrics.tanggal!.width, `Tanggal should be circular (>=39px) at ${vp.label}`).toBeGreaterThanOrEqual(39);
      }
    }

    expect(pageErrors).toHaveLength(0);
  });

  test("Guest /camera stays windowed and smooth at full capacity (100 photos + 15 videos)", async ({
    page,
  }) => {
    const mockItems = Array.from({ length: 115 }, (_, idx) => {
      const isVideo = idx >= 100;
      const id = `00000000-0000-4000-8000-${String(idx).padStart(12, "0")}`;
      return {
        id,
        mediaType: isVideo ? "video" : "photo",
        fileName: isVideo ? `clip_${idx}.mp4` : `photo_${idx}.jpg`,
        mimeType: isVideo ? "video/mp4" : "image/jpeg",
        byteSize: 12000,
        filterPreset: isVideo ? "dispo98" : "portra400",
        guestName: "Budi",
        driveFileId: `mock_${id}`,
        driveWebViewLink: `https://drive.google.com/file/d/mock_${id}/view`,
        previewUrl: `/api/moments/media/${id}/preview`,
        createdAt: new Date(Date.now() - idx * 1000).toISOString(),
      };
    });

    await page.route("**/api/moments/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          sessionId: "00000000-0000-4000-8000-999999999999",
          guestName: "Budi",
          quota: { photosUsed: 100, photosLimit: 100, videosUsed: 15, videosLimit: 15 },
          driveReady: true,
          folderUrl: "https://drive.google.com/drive/folders/19gTkLralcABCUF8tazlTnr5lGi0cInE3",
          items: mockItems,
        }),
      });
    });

    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto("/camera");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.getByText(/Foto 100\/100 • Video 15\/15/)).toBeVisible();
    await page.getByRole("radio", { name: "Portra 400" }).click();
    await page.getByRole("radio", { name: "Ilford Noir" }).click();

    // Open Rol Saya: only 18 cards should mount initially (NOT 115!)
    await page.getByRole("button", { name: /Buka Rol Saya/i }).click();
    const rollDialog = page.getByRole("dialog");
    await expect(rollDialog).toBeVisible();
    await expect(rollDialog.locator('[data-roll-card="true"]')).toHaveCount(18);

    // Clicking "Muat Lebih Banyak" loads the next batch of 18 (total 36)
    await rollDialog.getByRole("button", { name: /Muat Lebih Banyak/i }).click();
    await expect(rollDialog.locator('[data-roll-card="true"]')).toHaveCount(36);

    // Switching to Video tab shows all 15 videos smoothly
    await rollDialog.getByRole("button", { name: /Video \(15\)/i }).click();
    await expect(rollDialog.locator('[data-roll-card="true"]')).toHaveCount(15);
  });

  test("Guest /camera guards double-click upload and recovers from 503/429 responses", async ({
    page,
  }) => {
    let uploadAttempts = 0;
    await page.route("**/api/moments/upload-session", async (route) => {
      uploadAttempts += 1;
      if (uploadAttempts === 1) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Google Drive acara belum terhubung.",
          }),
        });
        return;
      }
      if (uploadAttempts === 2) {
        await route.fulfill({
          status: 429,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Terlalu banyak permintaan unggah.",
          }),
        });
        return;
      }
      await new Promise((r) => setTimeout(r, 150));
      await route.continue();
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/camera");
    await page.waitForLoadState("domcontentloaded");

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "retry-moment.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });

    const reviewDialog = page.getByRole("dialog");
    await expect(reviewDialog).toBeVisible();
    const saveBtn = reviewDialog.getByRole("button", { name: "Simpan ke Google Drive" });

    // Attempt 1 -> 503 alert keeps modal open
    await saveBtn.click();
    await expect(reviewDialog.getByRole("alert")).toContainText("Google Drive acara belum terhubung");

    // After an error, the button label switches to "Coba Unggah Lagi"
    const retryBtn = reviewDialog.getByRole("button", { name: "Coba Unggah Lagi" });

    // Attempt 2 -> 429 busy alert keeps modal open
    await retryBtn.click();
    await expect(reviewDialog.getByRole("alert")).toContainText("Server sedang sibuk");

    // Attempt 3 -> rapid double-click must only fire ONE upload-session request
    await retryBtn.dblclick();
    await expect(reviewDialog).toBeHidden();
    expect(uploadAttempts).toBe(3);
  });

  test("Guest /camera rejects 0-byte, unsupported files, and blocks uploads at full quota", async ({
    page,
  }) => {
    let uploadCalls = 0;
    await page.route("**/api/moments/upload-session", async (route) => {
      uploadCalls += 1;
      await route.continue();
    });

    await page.route("**/api/moments/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          sessionId: "00000000-0000-4000-8000-888888888888",
          guestName: "Budi",
          quota: { photosUsed: 100, photosLimit: 100, videosUsed: 15, videosLimit: 15 },
          driveReady: true,
          folderUrl: "https://drive.google.com/drive/folders/19gTkLralcABCUF8tazlTnr5lGi0cInE3",
          items: [],
        }),
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/camera");
    await page.waitForLoadState("domcontentloaded");
    await expect(page.getByText(/Foto 100\/100 • Video 15\/15/)).toBeVisible();

    const fileInput = page.locator('input[type="file"]');

    // 0-byte PNG rejected
    await fileInput.setInputFiles({
      name: "empty.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(0),
    });
    await expect(page.getByRole("dialog")).toBeHidden();

    // Unsupported PDF rejected
    await fileInput.setInputFiles({
      name: "doc.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4"),
    });
    await expect(page.getByRole("dialog")).toBeHidden();

    // Full photo & video quota blocks review modal
    await fileInput.setInputFiles({
      name: "over-limit.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });
    await expect(page.getByRole("dialog")).toBeHidden();

    await fileInput.setInputFiles({
      name: "over-limit.mp4",
      mimeType: "video/mp4",
      buffer: Buffer.from("fake-mp4"),
    });
    await expect(page.getByRole("dialog")).toBeHidden();

    expect(uploadCalls).toBe(0);
  });
});
