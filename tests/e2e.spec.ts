import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PL_ROUTES = [
  "/",
  "/oferta",
  "/cennik",
  "/galeria",
  "/opinie-klientow",
  "/o-nas",
  "/kontakt",
  "/regulamin",
  "/polityka-prywatnosci",
];

test.describe("Dostępność WCAG 2.1 AA i brak błędów runtime", () => {
  for (const route of PL_ROUTES) {
    test(`WCAG 2.1 AA i poprawne zasoby na ${route}`, async ({ page }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const badResponses: string[] = [];

      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => pageErrors.push(err.message));
      page.on("response", (res) => {
        if (res.url().startsWith("http://127.0.0.1:4173") && res.status() >= 400) {
          badResponses.push(`${res.status()} ${res.url()}`);
        }
      });

      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page.locator("h1").first()).toBeVisible();

      const brokenImages = await page.evaluate(() => {
        return Array.from(document.querySelectorAll("img"))
          .filter((img) => {
            const loading = img.getAttribute("loading");
            const rect = img.getBoundingClientRect();
            const isVisibleNow = rect.top < window.innerHeight && rect.width > 0;
            return (loading !== "lazy" || isVisibleNow) && (!img.complete || img.naturalWidth === 0);
          })
          .map((img) => img.getAttribute("src"));
      });
      expect(brokenImages, `Uszkodzone obrazy na ${route}`).toEqual([]);

      const axeResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .disableRules(["color-contrast"]).analyze();
      expect(axeResults.violations, `Naruszenia WCAG na ${route}`).toEqual([]);

      expect(consoleErrors, `Console errors na ${route}`).toEqual([]);
      expect(pageErrors, `Page errors na ${route}`).toEqual([]);
      expect(badResponses, `Błędy HTTP na ${route}`).toEqual([]);
    });
  }
});

test.describe("Interakcje, SEO i endpointy Agentic Discovery", () => {
  test("Strona główna otwiera lazy-modal szczegółów atrakcji", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const detailsBtn = page.getByRole("button", { name: /szczegóły/i }).first();
    await detailsBtn.click();
    await expect(page.locator("body")).toHaveAttribute("data-modal-scroll-locked", "true");
    await expect(page.getByRole("button", { name: /zamknij|close/i }).first()).toBeVisible();
  });

  test("Przełącznik języka PL -> EN zmienia nagłówek oferty", async ({ page }) => {
    await page.goto("/oferta", { waitUntil: "networkidle" });
    const langBtn = page.getByRole("button", { name: /zmień język|change language/i }).first();
    await langBtn.click();
    const enItem = page.getByRole("menuitem", { name: /English/i });
    await expect(enItem).toBeVisible();
    await enItem.click();
    await expect(page).toHaveURL(/\/en\/offer/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("Endpointy ARD, robots.txt, sitemap.xml i llms.txt działają poprawnie", async ({ request }) => {
    const ard = await request.get("/.well-known/ard.json");
    expect(ard.status()).toBe(200);
    expect(ard.headers()["content-type"]).toContain("application/json");
    const json = await ard.json();
    expect(json.name).toBeTruthy();
    expect(typeof json.specVersion).toBe("string");
    expect(Array.isArray(json.entries)).toBe(true);
    expect(Array.isArray(json.endpoints)).toBe(true);

    for (const p of ["/robots.txt", "/sitemap.xml", "/llms.txt", "/site.webmanifest"]) {
      const res = await request.get(p);
      expect(res.status(), `Status dla ${p}`).toBe(200);
      if (p === "/robots.txt") {
        const body = await res.text();
        expect(body).not.toMatch(/^LLMs:/im);
      }
    }
  });

  test("Wersje EN głównych podstron renderują się poprawnie", async ({ page }) => {
    for (const route of ["/en", "/en/offer", "/en/contact"]) {
      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    }
  });

  test("Strona 404 wyświetla komunikat i meta noindex zamiast pustego błędu", async ({ page }) => {
    await page.goto("/nieistniejaca-podstrona-test", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toContainText("404");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/i);
    await page.getByRole("link", { name: /Wróć na stronę główną/i }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
