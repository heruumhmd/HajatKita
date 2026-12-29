import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("E2E: Accessibility & WCAG Compliance", () => {
  const PAGES_TO_AUDIT = [
    { name: "Home Landing", path: "/" },
    { name: "Savings", path: "/savings" },
    { name: "Guests", path: "/guests" },
    { name: "Budget", path: "/budget" },
    { name: "Account", path: "/account" },
    { name: "Timeline", path: "/timeline" },
    { name: "Rundown", path: "/rundown" },
    { name: "Moments Host", path: "/moments" },
    { name: "Guest Camera", path: "/camera" },
  ];

  for (const p of PAGES_TO_AUDIT) {
    test(`Axe Accessibility scan on ${p.name} (${p.path})`, async ({ page }) => {
      await page.goto(p.path);
      await page.waitForLoadState("domcontentloaded");

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();

      const criticalViolations = accessibilityScanResults.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );

      if (criticalViolations.length > 0) {
        console.warn(
          `[A11Y REPORT] ${p.name} has ${criticalViolations.length} critical/serious accessibility issues:`
        );
        for (const v of criticalViolations) {
          console.warn(
            `   - [${v.impact?.toUpperCase()}] ${v.id}: ${v.help} (${v.nodes.length} occurrences) -> ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join("; ")}`
          );
        }
      }

      expect(
        criticalViolations,
        `Critical/serious Axe violations on ${p.name}: ${criticalViolations.map((v) => `${v.id} (${v.nodes.length})`).join(", ")}`
      ).toHaveLength(0);
    });
  }

  test("Icon-only buttons have accessible names on Landing page", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    const unlabeledButtons = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll("button"));
      const violations = [];

      for (const btn of buttons) {
        const text = btn.textContent?.trim() || "";
        const ariaLabel = btn.getAttribute("aria-label")?.trim() || "";
        const ariaLabelledBy = btn.getAttribute("aria-labelledby")?.trim() || "";
        const title = btn.getAttribute("title")?.trim() || "";

        if (!text && !ariaLabel && !ariaLabelledBy && !title) {
          violations.push({
            html: btn.outerHTML.slice(0, 100),
            className: btn.className,
          });
        }
      }
      return violations;
    });

    expect(
      unlabeledButtons,
      `Found unlabeled icon-only buttons: ${JSON.stringify(unlabeledButtons)}`
    ).toHaveLength(0);
  });
});
