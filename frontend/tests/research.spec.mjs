import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const base = "http://127.0.0.1:4173";
const docs = ["Network handbook", "Systems lab"].map((title, i) => ({
  _id: String(i + 1).repeat(24),
  title,
  processing: { state: "complete" },
  indexing: { state: "ready" },
}));
test("compare selected sources, inspect citations and confirm plan retention", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("token", "mock");
    localStorage.setItem("userInfo", JSON.stringify({ name: "Student" }));
  });
  let last,
    approvals = 0;
  await page.route("**/api/**", (r) => {
    const req = r.request(),
      u = new URL(req.url()).pathname;
    if (u.includes("library"))
      return r.fulfill({ json: { items: docs, total: 2 } });
    if (u.endsWith("/save")) {
      approvals++;
      return r.fulfill({ json: { ...last, savedAt: new Date() } });
    }
    if (req.method() === "POST") {
      const input = req.postDataJSON();
      const result =
        input.mode === "plan"
          ? {
              schedule: [
                {
                  date: "2027-01-01",
                  file: docs[0]._id,
                  minutes: 30,
                  activity: "Review latency",
                  reason: "Two recent errors",
                },
              ],
            }
          : {
              findings: [
                {
                  kind: "difference",
                  text: "The examples use different waiting periods.",
                  citations: docs.map((d, i) => ({
                    document: d._id,
                    title: d.title,
                    page: i + 1,
                    excerpt: i
                      ? "The timeout is five seconds."
                      : "The timeout is three seconds.",
                  })),
                },
              ],
            };
      last = {
        ...input,
        result,
        createdAt: new Date(),
        status: "completed",
        durationMs: 120,
        steps: [{}, {}, {}, {}],
      };
      return r.fulfill({ json: last });
    }
    return r.fulfill({
      json: { items: last ? [last] : [], total: last ? 1 : 0 },
    });
  });
  await page.goto(base + "/research");
  for (const d of docs)
    await page.getByText(d.title, { exact: false }).first().click();
  await page
    .getByLabel("Research objective")
    .fill("How do the timeout policies differ?");
  await page.getByRole("button", { name: "Run research" }).click();
  await expect(page.getByText(/different waiting periods/)).toBeVisible();
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1050 });
    await page.waitForTimeout(400);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    if (process.env.SHOTS)
      await page.screenshot({
        path: "/tmp/research" + width + ".png",
        fullPage: true,
      });
    const issues = await page.evaluate(async () =>
      (
        await window.axe.run("main", {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
          },
        })
      ).violations.map((v) => [
        v.id,
        v.impact,
        v.nodes.length,
        v.nodes[0].target,
      ]),
    );
    console.log("Research axe", width, JSON.stringify(issues));
    expect(
      issues.filter((v) => ["critical", "serious"].includes(v[1])),
    ).toEqual([]);
  }
  await page.getByRole("button", { name: "Study plan" }).click();
  await page.getByRole("button", { name: "Draft plan" }).click();
  await expect(page.getByText(/Review latency/)).toBeVisible();
  expect(approvals).toBe(0);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText(/Plan saved/)).toBeVisible();
  expect(approvals).toBe(1);
});
