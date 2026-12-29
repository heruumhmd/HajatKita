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
});
