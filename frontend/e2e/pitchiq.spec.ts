import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const ROUTES = ["/", "/predict", "/players", "/compare", "/squad", "/scout", "/insights", "/api-docs"];

async function preparePage(page: Page, theme: "dark" | "light") {
  await page.addInitScript((t) => {
    sessionStorage.setItem("pitchiq-intro-played", "1");
    localStorage.setItem("pitchiq-theme", t);
  }, theme);
}

function attachErrorListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // Ignore third-party player avatar CDN 404s that PlayerAvatar intentionally falls back from
      if (text.includes("cdn.sportmonks.com")) return;
      consoleErrors.push(text);
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    const url = res.url();
    if (res.status() >= 400 && !url.includes("cdn.sportmonks.com")) {
      failedRequests.push(`${res.status()} ${url}`);
    }
  });

  return { consoleErrors, pageErrors, failedRequests };
}

for (const theme of ["dark", "light"] as const) {
  test.describe(`All routes smoke + Axe accessibility (${theme} mode)`, () => {
    for (const route of ROUTES) {
      test(`${route} renders cleanly with zero errors and passes Axe (${theme})`, async ({ page }, testInfo) => {
        await preparePage(page, theme);
        const { consoleErrors, pageErrors, failedRequests } = attachErrorListeners(page);

        await page.goto(route, { waitUntil: "networkidle" });
        await expect(page.locator("main")).toBeVisible();

        // Wait briefly for dynamic charts/API data to settle
        await page.waitForTimeout(600);

        expect(pageErrors, `Uncaught page errors on ${route}`).toEqual([]);
        expect(consoleErrors, `Console errors on ${route}`).toEqual([]);
        expect(failedRequests, `Failed network requests on ${route}`).toEqual([]);

        // Mobile horizontal overflow check
        if (testInfo.project.name === "phone-390") {
          const overflow = await page.evaluate(() => {
            return document.documentElement.scrollWidth - document.documentElement.clientWidth;
          });
          expect(overflow, `Horizontal overflow on ${route} at 390px`).toBeLessThanOrEqual(2);
        }

        // Axe serious/critical accessibility audit
        const axe = await new AxeBuilder({ page })
          .disableRules(["color-contrast"]) // checked separately on main below to avoid canvas/SVG false positives
          .analyze();
        const seriousOrCritical = axe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        );
        expect(
          seriousOrCritical.map((v) => `${v.id}: ${v.help}`),
          `Axe violations on ${route} (${theme})`
        ).toEqual([]);

        // Check color contrast specifically on main content
        const contrastAxe = await new AxeBuilder({ page })
          .include("main")
          .withRules(["color-contrast"])
          .analyze();
        const seriousContrast = contrastAxe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        );
        expect(
          seriousContrast.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).slice(0, 2).join(" | ")}`),
          `Color contrast violations on ${route} (${theme})`
        ).toEqual([]);
      });
    }
  });
}

test.describe("Core interactive flows", () => {
  test("Player search -> profile -> share card + toggles + Ctrl+K", async ({ page }, testInfo) => {
    await preparePage(page, "dark");
    const { consoleErrors, pageErrors } = attachErrorListeners(page);

    await page.goto("/players", { waitUntil: "networkidle" });
    const searchInput = page.getByPlaceholder(/Search name/i);
    await searchInput.fill("Babar");
    await expect(page.getByText("Babar Azam").first()).toBeVisible({ timeout: 10000 });
    await page.getByText("Babar Azam").first().click();

    await expect(page).toHaveURL(/\/players\/\d+/);
    await expect(page.getByRole("heading", { name: /Babar Azam/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Download Player Card PNG/i })).toBeVisible();

    // Theme toggle, Sound toggle, Command palette
    const themeBtn = page.getByRole("button", { name: /Toggle (dark or light )?theme/i }).first();
    await themeBtn.click();
    const isDarkAfter = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    expect(isDarkAfter).toBe(false);

    const soundBtn = page.getByRole("button", { name: /Enable sound/i }).first();
    await soundBtn.click();
    await expect(page.getByRole("button", { name: /Mute sound/i }).first()).toBeVisible();

    if (testInfo.project.name === "desktop-1440") {
      await page.keyboard.press("Control+k");
      await expect(page.getByRole("dialog", { name: /Command palette/i })).toBeVisible();
      await page.keyboard.press("Escape");

      const reduceBtn = page.getByRole("button", { name: /Toggle reduced visual effects/i });
      await reduceBtn.click();
    } else {
      await page.getByRole("button", { name: /Search players and pages/i }).click();
      await expect(page.getByRole("dialog", { name: /Command palette/i })).toBeVisible();
      await page.getByRole("button", { name: /Close command palette/i }).click();
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("Role Predictor: existing player auto-fill and manual prediction", async ({ page }) => {
    await preparePage(page, "dark");
    await page.goto("/predict", { waitUntil: "networkidle" });

    // Pick existing player
    const autoFill = page.getByPlaceholder(/Type a name/i);
    await autoFill.fill("Babar Azam");
    await page.getByRole("button", { name: /Babar Azam/i }).first().click();
    await page.getByRole("button", { name: /Predict Playing Role/i }).click();
    await expect(page.getByText(/PREDICTED ROLE/i)).toBeVisible({ timeout: 15000 });

    // Switch to Batch CSV tab and back
    await page.getByRole("button", { name: /Batch CSV/i }).click();
    await expect(page.getByText(/Upload Players CSV/i)).toBeVisible();
    await page.getByRole("button", { name: /Single Profile/i }).click();

    // Manual prediction
    await page.getByRole("button", { name: /Predict Playing Role/i }).click();
    await expect(page.getByText(/Why /i)).toBeVisible({ timeout: 15000 });
  });

  test("Face-Off Compare renders 2 players and VS arena", async ({ page }) => {
    await preparePage(page, "dark");
    await page.goto("/compare", { waitUntil: "networkidle" });
    await expect(page.getByText("VS", { exact: true })).toBeVisible({ timeout: 12000 });
    await expect(page.getByText(/Overlaid Neon Radar Comparison/i)).toBeVisible();
  });

  test("Squad Builder auto-fills full XI and displays balance meter", async ({ page }) => {
    await preparePage(page, "dark");
    await page.goto("/squad", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Bangladesh XI/i }).click();
    await expect(page.getByText(/XI Power-Balance Gauge/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/11\/11/)).toBeVisible();
  });

  test("Talent Scout quiz runs to result and shows top 3 pros", async ({ page }) => {
    await preparePage(page, "dark");
    await page.goto("/scout", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Next Step/i }).click();
    await page.getByRole("button", { name: /Next Step/i }).click();
    await page.getByRole("button", { name: /Next Step/i }).click();
    await page.getByRole("button", { name: /Reveal My Pro Lookalikes/i }).click();
    await expect(page.getByText(/Top 3 Pro Cricketers You Most Resemble/i)).toBeVisible({ timeout: 15000 });
  });

  test("Insights charts render without crashing", async ({ page }) => {
    await preparePage(page, "dark");
    const { pageErrors } = attachErrorListeners(page);
    await page.goto("/insights", { waitUntil: "networkidle" });
    await expect(page.getByText(/12-Model Test Benchmark/i)).toBeVisible({ timeout: 12000 });
    await expect(page.getByText(/Top 10 Bowling Styles/i)).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("Mobile tap targets are >= 44px on primary navigation and actions", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "phone-390", "Mobile-only check");
    await preparePage(page, "dark");
    await page.goto("/", { waitUntil: "networkidle" });

    const smallButtons = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll("header button, nav a, nav button"));
      return els
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { text: el.textContent?.trim() || el.getAttribute("aria-label") || "", w: Math.round(r.width), h: Math.round(r.height) };
        })
        .filter((x) => x.w > 0 && x.h > 0 && (x.w < 44 || x.h < 44));
    });
    expect(smallButtons, "Mobile nav/header tap targets < 44px").toEqual([]);
  });
});
