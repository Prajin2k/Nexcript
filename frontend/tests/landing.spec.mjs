import { test, expect } from "@playwright/test";

test.describe("Nexcript Public Landing Page & SEO", () => {
  const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:4173";

  test("renders public landing page at / with interactive preview and attribution", async ({
    page,
  }) => {
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.goto(`${baseUrl}/`);
    await expect(page).toHaveURL(`${baseUrl}/`);

    await expect(
      page.getByRole("heading", { name: /Beyond reading\.\s*Into understanding\./i })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign In" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Get Started" }).first()).toBeVisible();

    // Interactive product preview tabs
    await page.getByRole("tab", { name: "AI Flashcards" }).click();
    await expect(page.getByText(/Why does quorum consistency require/i)).toBeVisible();
    await page.getByRole("button", { name: /Why does quorum consistency require/i }).click();
    await expect(page.getByText(/Quorum intersection requires R \+ W > N/i)).toBeVisible();

    await page.getByRole("tab", { name: "AI Quiz" }).click();
    await page.getByRole("button", { name: "Leader Election" }).click();

    await page.getByRole("tab", { name: "AI Chat" }).click();
    await expect(page.getByText(/randomized election timeouts/i)).toBeVisible();

    // Footer attribution
    const portfolioLink = page.getByRole("link", { name: "Prajin M" }).last();
    await expect(portfolioLink).toHaveAttribute("href", "https://prajindev.vercel.app/");

    expect(pageErrors).toEqual([]);
  });

  test("Sign In navigates to /login and Get Started adapts to auth state", async ({ page }) => {
    await page.goto(`${baseUrl}/`);
    await page.getByRole("link", { name: "Sign In" }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");

    await page.goto(`${baseUrl}/`);
    await page.getByRole("link", { name: "Get Started" }).first().click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");

    // When authenticated, Get Started navigates to /dashboard
    await page.evaluate(() => {
      localStorage.setItem("token", "mock-token");
      localStorage.setItem("userInfo", JSON.stringify({ id: "u1", name: "Prajin" }));
    });
    await page.goto(`${baseUrl}/`);
    await page.getByRole("link", { name: "Get Started" }).first().click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  });

  test("raw HTTP responses include prerendered / HTML and noindex SPA shell", async ({ page }) => {
    const rootRes = await page.request.get(`${baseUrl}/`);
    expect(rootRes.status()).toBe(200);
    const rootHtml = await rootRes.text();
    expect(rootHtml).toContain("Beyond reading.");
    expect(rootHtml).toContain('<meta name="robots" content="index, follow"');

    const appRes = await page.request.get(`${baseUrl}/app.html`);
    expect(appRes.status()).toBe(200);
    const appHtml = await appRes.text();
    expect(appHtml).toContain('<meta name="robots" content="noindex, nofollow"');
  });
});
