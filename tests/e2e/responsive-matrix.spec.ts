import { test, expect } from "@playwright/test";

const WORKSPACE_ROUTES = [
  "/account",
  "/activity",
  "/administration",
  "/alignment",
  "/budget",
  "/ceremony",
  "/guests",
  "/post-wedding",
  "/rundown",
  "/savings",
  "/seserahan",
  "/timeline",
  "/vendors",
];

const VIEWPORTS = [
  { width: 320, height: 568, label: "mobile-xs" },
  { width: 390, height: 844, label: "mobile" },
  { width: 768, height: 1024, label: "tablet-portrait" },
  { width: 1024, height: 768, label: "tablet-landscape" },
  { width: 1280, height: 800, label: "laptop" },
  { width: 1536, height: 864, label: "desktop" },
];

test.describe("E2E: Multi-Device Responsive Matrix", () => {
  for (const vp of VIEWPORTS) {
    test(`All workspace routes have 0 horizontal overflow and single h1 at ${vp.label} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const pageErrors: Error[] = [];
      page.on("pageerror", (err) => pageErrors.push(err));

      for (const route of WORKSPACE_ROUTES) {
        await page.goto(route);
        await page.waitForLoadState("domcontentloaded");
        await page.locator("h1").first().waitFor({ state: "visible", timeout: 5000 });

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          h1Count: document.querySelectorAll("h1").length,
        }));

        expect(
          metrics.scrollWidth,
          `Overflow on ${route} at ${vp.label}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
        ).toBeLessThanOrEqual(metrics.innerWidth);

        expect(
          metrics.h1Count,
          `Expected exactly 1 <h1> on ${route} at ${vp.label}, found ${metrics.h1Count}`
        ).toBe(1);
      }

      expect(pageErrors).toHaveLength(0);
    });
  }

  test("3-tier adaptive navigation: mobile bottom bar, tablet rail, laptop collapsible sidebar", async ({
    page,
  }) => {
    // 1. Mobile (390x844): bottom bar visible with /savings link, tablet rail hidden
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/budget");
    await page.waitForLoadState("domcontentloaded");

    const bottomBar = page.locator('[data-nav-chrome="bottom-bar"]');
    const tabletRail = page.locator('[data-nav-chrome="tablet-rail"]');
    const desktopSidebar = page.locator('[data-nav-chrome="desktop-sidebar"]');

    await expect(bottomBar).toBeVisible();
    await expect(tabletRail).toBeHidden();
    await expect(desktopSidebar).toBeHidden();

    const savingsTab = bottomBar.getByRole("link", { name: "Tabungan" });
    await expect(savingsTab).toHaveAttribute("href", "/savings");

    await bottomBar.getByRole("button", { name: "Buka Menu Lengkap" }).click();
    const drawer = page.locator('[data-nav-chrome="mobile-drawer"]');
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveClass(/-translate-x-full/);

    // 2. Tablet Portrait (768x1024): 72px icon rail visible, bottom bar hidden
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(tabletRail).toBeVisible();
    await expect(bottomBar).toBeHidden();
    await expect(desktopSidebar).toBeHidden();

    const railBox = await tabletRail.boundingBox();
    expect(Math.round(railBox?.width ?? 0)).toBe(72);

    await tabletRail.getByRole("button", { name: "Perluas menu navigasi" }).click();
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");

    // 3. Laptop (1280x800): desktop sidebar visible & collapsible to 72px
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(desktopSidebar).toBeVisible();
    await expect(tabletRail).toBeHidden();
    await expect(bottomBar).toBeHidden();

    const expandedWidth = Math.round((await desktopSidebar.boundingBox())?.width ?? 0);
    expect(expandedWidth).toBeGreaterThanOrEqual(230);

    await desktopSidebar.getByRole("button", { name: "Ciutkan sidebar" }).click();
    await expect(desktopSidebar).toHaveClass(/w-\[72px\]/);
    await desktopSidebar.getByRole("button", { name: "Perluas sidebar" }).click();
    await expect(desktopSidebar).not.toHaveClass(/w-\[72px\]/);
  });

  test("Bottom-sheet modal opens cleanly without overflow on mobile 320x568 and closes on Escape", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    await page.getByRole("button", { name: "Masuk Google" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});
