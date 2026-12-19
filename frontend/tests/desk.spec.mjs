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
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
async function shot(page, name) {
  if (process.env.A11Y) {
    if (!(await page.evaluate(() => !!window.axe)))
      await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const issues = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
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
    console.log("AXE", name, JSON.stringify(issues));
    expect(
      issues.filter((v) => ["critical", "serious"].includes(v[1])),
    ).toEqual([]);
  }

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
  await expect
    .poll(() =>
      page.evaluate(() =>
        CSS.highlights.get("nx-source")?.values().next().value?.toString(),
      ),
    )
    .toBe("Indexes accelerate retrieval");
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
test("study schedule, topic metrics, exam answers and review controls", async ({
  page,
}) => {
  await setup(page);
  const file = id,
    card = "6b22464a5be17230eb60b80d";
  const dashboard = {
    zone: "Asia/Kolkata",
    language: "Tamil",
    goal: 5,
    completed: 2,
    today: "2026-12-19",
    streak: { current: 3, longest: 7 },
    correct: 7,
    total: 10,
    pending: [],
    files: [doc],
    cards: [{ file, card, _id: card, due: "2026-12-18", version: 1 }],
    activity: [{ file, date: "2026-12-19", type: "Quiz", score: 7, total: 10 }],
    topics: [
      {
        label: "Database indexes",
        file,
        page: 2,
        sessions: 2,
        total: 5,
        correct: 2,
        status: "Weak",
        mistakes: 3,
        recent: [false, false, true, false, true],
        last: "2026-12-19",
      },
    ],
  };
  const source = { excerpt: "Indexes accelerate retrieval", page: 2 };
  let done = false,
    choice = "";
  await page.route("**/api/learning/**", (r) => {
    const u = r.request().url();
    if (u.includes("/exams/")) {
      if (r.request().method() === "PATCH") {
        const body = r.request().postDataJSON();
        done = body.finish;
        choice = body.choices[0];
      }
      return r.fulfill({
        json: {
          file,
          mode: "Assessment",
          total: 1,
          revision: 0,
          state: done ? "graded" : "pending",
          questions: [
            {
              question: "What accelerates retrieval?",
              options: ["Indexes", "Deletes"],
              choice,
              ...(done
                ? {
                    answer: "Indexes",
                    source,
                    explanation: "Indexes locate records.",
                  }
                : {}),
            },
          ],
          score: done ? 1 : undefined,
          incorrect: 0,
          unanswered: 0,
        },
      });
    }
    return r.fulfill({
      json: u.includes("/cards/")
        ? [
            {
              _id: card,
              question: "What does an index do?",
              answer: "It accelerates retrieval.",
              source,
            },
          ]
        : u.includes("/reviews")
          ? { due: "2026-12-22" }
          : u.includes("/exams")
            ? { attemptId: card }
            : u.includes("/notes")
              ? {
                  items: [
                    {
                      title: "Unit 1",
                      sections: [{ text: "Database indexes", ...source }],
                      language: "Tamil",
                    },
                  ],
                  total: 1,
                }
              : dashboard,
    });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + "/learn");
  await expect(
    page.getByText("Database indexes", { exact: true }),
  ).toBeVisible();
  await shot(page, "dashboard");
  await page.getByRole("link", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Reveal answer" }).click();
  await shot(page, "review");
  await page.getByRole("button", { name: "Good", exact: true }).click();
  await expect(page.getByText(/Next review 2026/)).toBeVisible();
  await page.getByRole("link", { name: "Exam", exact: true }).click();
  await shot(page, "exam");
  await page.getByRole("button", { name: "Start exam" }).click();
  await expect(page.getByText("Indexes locate records.")).toHaveCount(0);
  await page.getByLabel("Indexes", { exact: true }).check();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText(/Results · 1/)).toBeVisible();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.getByText(/Unit 1 ·/).click();
  await expect(page.getByText(source.excerpt)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 810 });
  await page.goto(base + "/learn");
  await expect(
    page.getByText("Database indexes", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await shot(page, "studyMobile");
});
test("stop aborts generation, preserves the question and supports retry", async ({
  page,
}) => {
  await setup(page);
  await page.addInitScript(() => localStorage.setItem("darkMode", "false"));
  let release;
  const waiting = new Promise((r) => {
    release = r;
  });
  let first = true;
  await page.route("**/api/chat/**", async (r) => {
    if (first && r.request().method() === "POST") {
      first = false;
      await waiting;
      return r.abort().catch(() => {});
    }
    return r.fallback();
  });
  await page.goto(base + "/workspace/" + id);
  await page.getByLabel("Ask Nexcript").fill("Retry my question");
  await page.getByRole("button", { name: "Send" }).click();
  await expect.poll(() => first).toBe(false);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  release();
  await expect(page.getByLabel("Ask Nexcript")).toHaveValue(
    "Retry my question",
  );
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(
    page.getByText(/Indexes accelerate retrieval\. \[1\]/),
  ).toBeVisible();
  await shot(page, "light");
  await page.getByRole("button", { name: "Regenerate" }).click();
  await expect(page.getByRole("button", { name: "Regenerate" })).toBeEnabled();
});
test("folder navigation, filtering and conversation drafts stay separate", async ({
  page,
}) => {
  await setup(page);
  const item = {
    _id: "6b22464a5be17230eb60b80e",
    name: "Revision",
    count: 0,
    updatedAt: new Date().toISOString(),
  };
  let folder = false,
    session = false;
  await page.route("**/api/workspace/folders", (r) => {
    if (r.request().method() === "POST") {
      folder = true;
      return r.fulfill({ json: item });
    }
    return r.fulfill({ json: folder ? [item] : [] });
  });
  await page.route("**/api/workspace/threads/**", (r) => {
    if (r.request().method() === "POST") {
      session = true;
      return r.fulfill({ json: item });
    }
    return r.fulfill({
      json: { items: session ? [item] : [], total: Number(session) },
    });
  });
  await page.goto(base + "/library");
  page.once("dialog", (d) => d.accept("Revision"));
  await page.getByRole("button", { name: "New folder" }).click();
  await page.getByLabel("Folder", { exact: true }).selectOption(item._id);
  const result = page.waitForRequest(
    (r) =>
      r.url().includes("q=Database") && r.url().includes("folder=" + item._id),
  );
  await page
    .getByRole("searchbox", { name: "Search documents" })
    .fill("Database");
  await result;
  await page.getByRole("link", { name: doc.title }).click();
  await page.getByLabel("Ask Nexcript").fill("Original draft");
  page.once("dialog", (d) => d.accept("Revision"));
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect(page.getByLabel("Ask Nexcript")).toHaveValue("");
  await page.getByLabel("Conversation", { exact: true }).selectOption("");
  await expect(page.getByLabel("Ask Nexcript")).toHaveValue("Original draft");
  await page.getByLabel("Ask Nexcript").fill("");
  await page.getByLabel("Find text").fill("retrieval");
  await page.getByRole("button", { name: "Find next" }).click();
  await expect(page.getByRole("spinbutton")).toHaveValue("2");
});
