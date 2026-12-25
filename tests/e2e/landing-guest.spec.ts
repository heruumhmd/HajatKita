import { test, expect } from "@playwright/test";

test.describe("E2E: Guest Landing Page & Responsiveness Matrix", () => {
  const VIEWPORTS = [
    { width: 320, height: 568, name: "iPhone SE 1st gen" },
    { width: 375, height: 667, name: "iPhone SE 2nd gen" },
    { width: 390, height: 844, name: "iPhone 12/13/14" },
    { width: 768, height: 1024, name: "iPad Portrait" },
    { width: 1024, height: 768, name: "iPad Landscape" },
    { width: 1280, height: 800, name: "MacBook/Laptop" },
    { width: 1536, height: 864, name: "Desktop HD" },
  ];

  for (const vp of VIEWPORTS) {
    test(`Landing page has no horizontal overflow on ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");
      await page.waitForLoadState("domcontentloaded");

      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const innerWidth = await page.evaluate(() => window.innerWidth);

      expect(
        scrollWidth,
        `Horizontal overflow on ${vp.name} (${vp.width}px): scrollWidth=${scrollWidth}, innerWidth=${innerWidth}`
      ).toBeLessThanOrEqual(innerWidth);
    });
  }

  test("Landing hero headline and primary CTA fit above the fold on 1280x800", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    const headingBox = await heading.boundingBox();
    expect(headingBox).not.toBeNull();
    expect((headingBox?.y ?? 0) + (headingBox?.height ?? 0)).toBeLessThanOrEqual(800);

    const primaryCta = page.getByRole("button", { name: "Mulai dengan Google" });
    await expect(primaryCta).toBeVisible();
    const ctaBox = await primaryCta.boundingBox();
    expect(ctaBox).not.toBeNull();
    expect((ctaBox?.y ?? 0) + (ctaBox?.height ?? 0)).toBeLessThanOrEqual(800);
  });

  test("Landing feature anchor #fitur exists and switches tabs", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    const fitur = page.locator("#fitur");
    await expect(fitur).toBeVisible();
    await fitur.scrollIntoViewIfNeeded();

    const syncTab = page.getByRole("tab", { name: /Sinkronisasi Pasangan/i });
    await expect(syncTab).toBeVisible();
    await syncTab.click();
    await expect(syncTab).toHaveAttribute("aria-selected", "true");
  });

  test("Primary landing interactive buttons meet 44px touch target height on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    const primaryButtons = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll("button"));
      return btns
        .map((btn) => {
          const rect = btn.getBoundingClientRect();
          return {
            text: btn.textContent?.trim() || "",
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          };
        })
        .filter((b) => b.width > 0 && b.height > 0 && (b.width < 44 || b.height < 44));
    });

    expect(
      primaryButtons,
      `Buttons smaller than 44x44px: ${JSON.stringify(primaryButtons)}`
    ).toHaveLength(0);
  });
});
