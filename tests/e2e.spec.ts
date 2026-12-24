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
  "/konfigurator",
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
        .analyze();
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
    const resPl = await page.goto("/nieistniejaca-podstrona-test", { waitUntil: "networkidle" }); expect(resPl?.status()).toBe(404);
    await expect(page.locator("h1").first()).toContainText("404");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/i);
    await page.getByRole("link", { name: /Wróć na stronę główną/i }).click();
    await expect(page).toHaveURL(/\/$/); const resEn = await page.goto("/en/non-existent-page-test", { waitUntil: "networkidle" }); expect(resEn?.status()).toBe(404); await expect(page.locator("h1").first()).toContainText("Page Not Found"); await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/i);
  });
  test("Open Agentic Web i Schema.org JSON-LD działają poprawnie", async ({ page, request }) => {
    for (const ep of ["/agent-manifest.json", "/slodkolandia.network.json", "/links.json", "/agent-mcp.json", "/.well-known/nsdeploy.json", "/.well-known/nsdeploy-agent.json", "/bridge/agent-manifest.json"]) {
      const res = await request.get(ep);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("application/json");
      expect(res.headers()["access-control-allow-origin"]).toBe("*");
    }
    for (const ep of ["/slodkolandia-catalog.js", "/site-actions.js", "/bridge/bridge-actions.js", "/runtime/index.js"]) {
      const res = await request.get(ep);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toMatch(/javascript/i);
      expect(res.headers()["access-control-allow-origin"]).toBe("*");
    }
    const bridgeHtml = await request.get("/bridge/action-bridge.html");
    expect(bridgeHtml.status()).toBe(200);
    expect(bridgeHtml.headers()["x-frame-options"]).toBeUndefined();
    await page.goto("/", { waitUntil: "networkidle" });
    const ldJsonText = await page.locator('script[type="application/ld+json"]').first().textContent();
    const ldJson = JSON.parse(ldJsonText || "{}");
    expect(ldJson["@type"]).toBe("LocalBusiness");
    expect(Array.isArray(ldJson.hasOfferCatalog?.itemListElement)).toBe(true);
  });

  test("Konfigurator odrzuca pionowe zdjęcie, przyjmuje poziome i generuje podgląd oraz wycenę", async ({ page }) => {
    await page.goto("/konfigurator", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Dodaj: Namiot imprezowy 6×6\s+m/i }).click();
    await page.getByRole("button", { name: /Dalej: Teren i wymiary/i }).click();
    const makePng = async (w: number, h: number) => {
      const b64 = await page.evaluate(({ w, h }) => {
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#4d7c0f";
        ctx.fillRect(0, 0, w, h);
        return c.toDataURL("image/png").split(",")[1];
      }, { w, h });
      return Buffer.from(b64, "base64");
    };
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({ name: "pionowe.png", mimeType: "image/png", buffer: await makePng(500, 900) });
    await expect(page.getByRole("alert")).toBeVisible();
    await fileInput.setInputFiles({ name: "poziome.png", mimeType: "image/png", buffer: await makePng(1200, 675) });
    await expect(page.getByText(/1200×675 px/)).toBeVisible();
    await page.getByRole("button", { name: /Generuj wizualizację i\s+wycenę/i }).click();
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.getByText(/Wycenione zamówienie/i)).toBeVisible();
  });

  test("Przełącznik motywu jasny/ciemny wyraźnie zmienia tło i utrwala wybór", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const body = page.locator("body");
    const lightBg = await body.evaluate((el) => getComputedStyle(el).backgroundColor);
    const themeBtn = page.getByRole("button", { name: /tryb ciemny|dark/i }).first();
    await themeBtn.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    const darkBg = await body.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(darkBg).not.toBe(lightBg);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("Przełączanie języka zachowuje pozycję scrolla na tej samej podstronie", async ({ page }) => {
    await page.goto("/oferta", { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" as ScrollBehavior }));
    await page.waitForTimeout(100);
    await page.getByRole("button", { name: /Zmień język|Change language/i }).first().click();
    await page.getByRole("menuitem", { name: /English/i }).click();
    await expect(page).toHaveURL(/\/en\/offer$/);
    await page.waitForTimeout(250);
    const yAfter = await page.evaluate(() => window.scrollY);
    expect(Math.abs(yAfter - 900)).toBeLessThan(40);
  });

  test("Konfigurator zachowuje krok i wybór po przełączeniu języka", async ({ page }) => {
    await page.goto("/konfigurator", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Dodaj: Namiot imprezowy 6×6\s+m/i }).click();
    await page.getByRole("button", { name: /Dalej: Teren i wymiary/i }).click();
    await expect(page.getByRole("button", { name: /Generuj wizualizację i\s+wycenę/i })).toBeVisible();
    await page.getByRole("button", { name: /Zmień język|Change language/i }).first().click();
    await page.getByRole("menuitem", { name: /English/i }).click();
    await expect(page).toHaveURL(/\/en\/configurator$/);
    await expect(page.getByRole("button", { name: /Generate Preview & Quote/i })).toBeVisible();
  });

  test("Podstrona /wynajem-namiotow-radom renderuje ofertę namiotową i poprawne meta 50/150", async ({ page }) => {
    await page.goto("/wynajem-namiotow-radom", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1, name: /Wynajem namiotów imprezowych Radom/i })).toBeVisible();
    const title = await page.title();
    const desc = await page.locator('meta[name="description"]').getAttribute("content");
    expect(title.length).toBe(50);
    expect((desc || "").length).toBe(150);
    await expect(page.getByText(/Namiot imprezowy 6×6\s+m/i)).toBeVisible();
  });

  test("Przycisk Namioty imprezowe na / jest czytelny na hover w motywie jasnym", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));
    const btn = page.getByRole("button", { name: /Namioty imprezowe \(do 30\s+km\)/i });
    await btn.scrollIntoViewIfNeeded();
    await btn.hover();
    await page.waitForTimeout(200);
    const axe = await new AxeBuilder({ page })
      .include('a[href="/wynajem-namiotow-radom"] button')
      .withRules(["color-contrast"])
      .analyze();
    expect(axe.violations).toEqual([]);
  });
  test("Integracja konfigurator -> /kontakt przenosi wycenę, ogrzewanie i checkboxy", async ({ page }) => {
    await page.goto("/konfigurator", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Dodaj: Namiot imprezowy 6×6\s+m/i }).click();
    await page.getByRole("button", { name: /Dodaj: Ogrzewanie do namiotu/i }).click();
    await page.getByRole("button", { name: /Dalej: Teren i wymiary/i }).click();
    await page.getByRole("button", { name: /Generuj wizualizację i\s+wycenę/i }).click();
    await page.getByRole("button", { name: /Przejdź do zapytania o\s+termin/i }).click();
    await expect(page).toHaveURL(/\/kontakt$/);
    const msg = await page.locator("#message").inputValue();
    expect(msg).toMatch(/Ogrzewanie do namiotu/i);
    expect(msg).toMatch(/\d+\s*PLN/);
    expect(msg).not.toContain("{l.subtotal}");
    expect(msg).not.toMatch(/\bod\s+od\b/i);
    await expect(page.locator("#namioty")).toBeChecked();
    await expect(page.locator("#ogrzewanie")).toBeChecked();
  });

  test("Formularz kontaktowy wysyła payload JSON do Formspree (mock) i resetuje pola", async ({ page }) => {
    let capturedBody: Record<string, unknown> | null = null;
    await page.route("https://formspree.io/**", async (route) => {
      capturedBody = JSON.parse(route.request().postData() || "{}");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    });
    await page.goto("/kontakt", { waitUntil: "networkidle" });
    await page.locator("#name").fill("Jan Testowy");
    await page.locator("#email").fill("jan@example.com");
    await page.locator("#message").fill("Wiadomość testowa z automatycznego testu E2E.");
    await page.getByRole("button", { name: /Wyślij Zapytanie/i }).click();
    await expect(page.getByText(/Zapytanie wysłane!/i).first()).toBeVisible();
    expect(capturedBody).not.toBeNull();
    expect((capturedBody as Record<string, unknown>).email).toBe("jan@example.com");
    await expect(page.locator("#name")).toHaveValue("");
  });

  test("Wszystkie 12 statycznych shelli HTML (PL+EN) ma inline CSS, min-h-screen, lang i brak preloadu Hero", async ({ request }) => {
    const shells = [
      { route: "/konfigurator", lang: "pl", locale: "pl_PL" },
      { route: "/oferta", lang: "pl", locale: "pl_PL" },
      { route: "/o-nas", lang: "pl", locale: "pl_PL" },
      { route: "/cennik", lang: "pl", locale: "pl_PL" },
      { route: "/kontakt", lang: "pl", locale: "pl_PL" },
      { route: "/galeria", lang: "pl", locale: "pl_PL" },
      { route: "/en/configurator", lang: "en", locale: "en_GB" },
      { route: "/en/offer", lang: "en", locale: "en_GB" },
      { route: "/en/about-us", lang: "en", locale: "en_GB" },
      { route: "/en/pricing", lang: "en", locale: "en_GB" },
      { route: "/en/contact", lang: "en", locale: "en_GB" },
      { route: "/en/gallery", lang: "en", locale: "en_GB" },
    ];
    for (const s of shells) {
      const res = await request.get(s.route);
      expect(res.status(), s.route).toBe(200);
      const html = await res.text();
      expect(html, `${s.route} lang`).toContain(`<html lang="${s.lang}"`);
      expect(html, `${s.route} og:locale`).toContain(`property="og:locale" content="${s.locale}"`);
      expect(html, `${s.route} inline <style>`).toContain("<style>");
      expect(html, `${s.route} brak blokujacego CSS`).not.toMatch(/rel="stylesheet"[^>]*href="\/assets\//);
      expect(html, `${s.route} min-h-screen`).toContain("min-h-screen");
      expect(html, `${s.route} brak preloadu Hero`).not.toContain("/img/n/32.avif");
    }
  });
  test("Pozostałe trasy EN renderują się bez błędów JS", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    for (const route of ["/en/about-us", "/en/gallery", "/en/pricing", "/en/configurator", "/en/tent-rental-radom"]) {
      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    }
    expect(pageErrors).toEqual([]);
  });

  test("Konfigurator pozwala wpisać dowolne ilości i na mobile przewija do mapki terenu", async ({ page }) => {
    await page.route("**/*cookie-script.com/**", (r) => r.abort());
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/konfigurator", { waitUntil: "networkidle" });

    const clothInput = page.getByRole("spinbutton", { name: /Ilość:\s*Biały obrus na stół/i });
    const heaterInput = page.getByRole("spinbutton", { name: /Ilość:\s*Ogrzewanie do namiotu/i });

    await clothInput.fill("50");
    await heaterInput.fill("10");
    await expect(clothInput).toHaveValue("50");
    await expect(heaterInput).toHaveValue("10");
    await expect(page.getByText(/1500 PLN/)).toBeVisible();

    await page.getByRole("button", { name: /Dodaj: Namiot imprezowy 6×6\s+m/i }).click();
    await page.getByRole("button", { name: /Dalej: Teren i wymiary/i }).click();
    await expect(page.getByRole("button", { name: /Generuj wizualizację i\s+wycenę/i })).toBeVisible();

    await page.getByRole("button", { name: /Generuj wizualizację i\s+wycenę/i }).click();
    await expect(page.locator("canvas")).toBeInViewport({ timeout: 5000 });
  });
});