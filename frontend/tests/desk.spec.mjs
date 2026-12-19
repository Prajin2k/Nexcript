import { test, expect } from "@playwright/test";
import { buildTextPdf } from "../../backend/tests/fixture.js";
const id = "6b22464a5be17230eb60b80c",
  base = "http://127.0.0.1:4173";
const doc = {
  _id: id,
  title: "Database systems.pdf",
  processing: { state: "complete" },
  indexing: { state: "ready" },
};
async function setup(page) {
  const pdf = await buildTextPdf([
    "Introduction to databases",
    "Indexes accelerate retrieval",
  ]);
  await page.addInitScript(() => {
    localStorage.setItem("token", "mock");
    localStorage.setItem("userInfo", JSON.stringify({ name: "Student" }));
  });
  let messages = [];
  await page.route("**/api/**", (r) => {
    const u = new URL(r.request().url()).pathname.slice(5);
    if (u.startsWith("upload/file/"))
      return r.fulfill({ body: pdf, contentType: "application/pdf" });
    if (u.startsWith("chat/") && r.request().method() === "POST") {
      const answer = "Indexes accelerate retrieval. [1]",
        citations = [{ page: 2, excerpt: "Indexes accelerate retrieval" }];
      messages = [
        { sender: "user", text: r.request().postDataJSON().question },
        { sender: "ai", text: answer, citations },
      ];
      return r.fulfill({
        contentType: "application/x-ndjson",
        body:
          [
            { type: "started" },
            { type: "delta", data: "Indexes" },
            { type: "citations", data: citations },
            { type: "complete", data: { answer, citations } },
          ]
            .map((e) => JSON.stringify(e))
            .join("\n") + "\n",
      });
    }
    return r.fulfill({
      json: u.startsWith("chat/")
        ? messages
        : u.startsWith("documents/")
          ? doc
          : u === "workspace/library"
            ? { items: [doc], total: 1 }
            : u === "workspace/folders"
              ? []
              : { items: [], total: 0 },
    });
  });
}
async function shot(page, name) {
  if (process.env.SHOTS)
    await page.screenshot({ path: "/tmp/" + name + ".png" });
}
test("private PDF, chat stream, citation, responsive layout and library", async ({
  page,
}) => {
  await setup(page);
  const start = Date.now();
  await page.goto(base + "/workspace/" + id);
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 12000 });
  console.log("First PDF canvas ms", Date.now() - start);
  await page.getByLabel("Ask Nexcript").fill("What do indexes do?");
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByRole("button", { name: /\[1\] Page 2/ }).click();
  await expect(page.getByRole("spinbutton")).toHaveValue("2");
  await expect(page.locator(".textLayer")).toContainText("Indexes");
  await page.getByLabel("Reader width").press("ArrowRight");
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.getByRole("button", { name: "Chat", exact: true }).click();
    if (width < 950) {
      await page.getByRole("button", { name: "Reader", exact: true }).click();
      await expect(page.locator("canvas").first()).toBeVisible();
      await page.getByRole("button", { name: "Chat", exact: true }).click();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await shot(page, "desk" + width);
  }
  await page.goto(base + "/library");
  await expect(page.getByText(doc.title)).toBeVisible();
  await shot(page, "libraryMobile");
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.waitForTimeout(400);
  await shot(page, "library");
});
