import { test, expect } from "@playwright/test";

const SAMPLE_FILE_ID = "6b22464a5be17230eb60b80c";

const setupApiMocks = async (page, { emptyFilesInitially = false } = {}) => {
  let files = emptyFilesInitially
    ? []
    : [
        {
          _id: SAMPLE_FILE_ID,
          title: "sample-notes.pdf",
          fileType: "pdf",
          summary: "",
          createdAt: new Date().toISOString(),
        },
      ];

  let chatMessages = [];

  await page.route("**/api/**", async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.endsWith("/api/auth/login") && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Login successful",
          token: "mock-jwt-token",
          user: {
            id: "u1",
            name: "Test Student",
            email: "test@example.com",
            role: "student",
          },
        }),
      });
    }

    if (url.endsWith("/api/auth/register") && method === "POST") {
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          message: "User registered successfully",
          user: {
            id: "u1",
            name: "Test Student",
            email: "test@example.com",
            role: "student",
          },
        }),
      });
    }

    if (url.endsWith("/api/documents/" + SAMPLE_FILE_ID))
      return route.fulfill({ json: files[0] });
    if (url.endsWith("/api/auth/logout")) return route.fulfill({ status: 204 });
    if (url.endsWith("/api/history") && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(files),
      });
    }

    if (url.includes(`/api/history/${SAMPLE_FILE_ID}`) && method === "DELETE") {
      files = files.filter((f) => f._id !== SAMPLE_FILE_ID);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "File deleted successfully" }),
      });
    }

    if (url.endsWith("/api/upload/pdf") && method === "POST") {
      const uploaded = {
        _id: SAMPLE_FILE_ID,
        title: "uploaded-doc.pdf",
        fileType: "pdf",
        createdAt: new Date().toISOString(),
      };
      files = [uploaded];
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          message: "File Uploaded Successfully",
          upload: uploaded,
        }),
      });
    }

    if (url.includes(`/api/upload/file/${SAMPLE_FILE_ID}`)) {
      return route.fulfill({
        status: 200,
        contentType: "application/pdf",
        body: Buffer.from("%PDF-1.4\n%Mock PDF\n"),
      });
    }

    if (
      url.includes(`/api/ai/summary/${SAMPLE_FILE_ID}`) &&
      method === "POST"
    ) {
      const summary = "- **Core Concept:** Node.js runs on V8.";
      if (files[0]) files[0].summary = summary;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          summary,
          warning: "Partial summary. Some content was omitted.",
        }),
      });
    }

    if (url.endsWith("/api/ai/translate") && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          translation: "- **Concept Clé:** Node.js fonctionne sur V8.",
        }),
      });
    }

    if (url.includes(`/api/flashcards/${SAMPLE_FILE_ID}`) && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          flashcards: [
            { question: "What engine powers Node.js?", answer: "Chrome V8" },
            {
              question: "What I/O model does Node.js use?",
              answer: "Event-driven non-blocking I/O",
            },
          ],
        }),
      });
    }

    if (url.includes(`/api/quiz/${SAMPLE_FILE_ID}`) && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          attemptId: SAMPLE_FILE_ID,
          difficulty: "hard",
          quiz: [
            {
              question: "Which engine executes JavaScript in Node.js?",
              options: ["SpiderMonkey", "V8", "JavaScriptCore", "Chakra"],
              id: 0,
            },
          ],
        }),
      });
    }

    if (url.endsWith("/api/quiz-results/save") && method === "POST") {
      expect(route.request().postDataJSON()).toEqual({
        fileId: SAMPLE_FILE_ID,
        attemptId: SAMPLE_FILE_ID,
        answers: [{ id: 0, option: "V8" }],
      });
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ score: 1, total: 1, percentage: 100 }),
      });
    }

    if (url.includes(`/api/chat/${SAMPLE_FILE_ID}`) && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(chatMessages),
      });
    }

    if (url.includes(`/api/chat/${SAMPLE_FILE_ID}`) && method === "POST") {
      const body = route.request().postDataJSON();
      const answer = `Answer based on document: V8 powers Node.js (${body.question}).`;
      chatMessages = [
        ...chatMessages,
        { sender: "user", text: body.question },
        { sender: "ai", text: answer },
      ];
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ answer }),
      });
    }

    return route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ message: "Not found" }),
    });
  });
};

test.describe("Nexcript Production Build E2E Regression Suite", () => {
  test("redirects unauthenticated users to /login", async ({ page }) => {
    const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:4173";
    await page.goto(`${baseUrl}/dashboard`);
    await expect(page).toHaveURL(/\/login/);
  });

  test("handles 0-file empty states on all dashboard AI cards without blank white screens", async ({
    page,
  }) => {
    const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:4173";
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await setupApiMocks(page, { emptyFilesInitially: true });

    await page.goto(`${baseUrl}/login`);
    await page.fill('input[name="email"]', "test@example.com");
    await page.fill('input[name="password"]', "Password123!");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);

    for (const [cardTitle, feature] of [
      ["AI Summary", "summary"],
      ["AI Flashcards", "flashcards"],
      ["AI Quiz", "quiz"],
      ["AI Chat", "chat"],
    ]) {
      await page.goto(`${baseUrl}/dashboard`);
      await page.getByText(cardTitle).first().click();
      await expect(page).toHaveURL(new RegExp(`/select-file/${feature}`));
      await expect(page.getByText("No Documents Uploaded Yet")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Upload Document" }),
      ).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
  });

  test("completes full feature workflow (Summary, Translate, Flashcards, Quiz, Chat, Preview, Invalid ID, Mobile, Logout)", async ({
    page,
  }) => {
    const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:4173";
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await setupApiMocks(page, { emptyFilesInitially: false });

    await page.goto(`${baseUrl}/login`);
    await page.fill('input[name="email"]', "test@example.com");
    await page.fill('input[name="password"]', "Password123!");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);

    // Summary + Translation
    await page.getByText("AI Summary").first().click();
    await page.getByText("sample-notes.pdf").first().click();
    await expect(page).toHaveURL(new RegExp(`/summary/${SAMPLE_FILE_ID}`));
    await expect(page.getByText("Node.js runs on V8")).toBeVisible();

    await expect(page.getByText(/Partial summary/)).toBeVisible();
    await page.locator("select").selectOption("French");
    await expect(page.getByText("Node.js fonctionne sur V8")).toBeVisible();

    // Flashcards
    await page.goto(`${baseUrl}/flashcards/${SAMPLE_FILE_ID}`);
    await expect(page.getByText("Card 1 / 2")).toBeVisible();
    await expect(page.getByText("What engine powers Node.js?")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText("Card 2 / 2")).toBeVisible();

    // Quiz
    await page.goto(`${baseUrl}/quiz/${SAMPLE_FILE_ID}`);
    await page.getByRole("button", { name: "Hard" }).click();
    await expect(
      page.getByText("Which engine executes JavaScript in Node.js?"),
    ).toBeVisible();
    await page.getByRole("button", { name: "V8" }).click();
    await page.getByRole("button", { name: "Next Question" }).click();
    await expect(page.getByText("Quiz Completed")).toBeVisible();

    // Chat + Resume Reviewer + Voice Input fallback/mock
    await page.goto(`${baseUrl}/chat/${SAMPLE_FILE_ID}`);
    await page.fill(
      'input[placeholder="Ask a question..."]',
      "What engine powers Node.js?",
    );
    await page.press('input[placeholder="Ask a question..."]', "Enter");
    await expect(page.getByText(/V8 powers Node\.js/)).toBeVisible();

    await page.fill(
      'input[placeholder="Ask a question..."]',
      "Review my resume ATS formatting",
    );
    await page.press('input[placeholder="Ask a question..."]', "Enter");
    await expect(
      page.getByText(/Review my resume ATS formatting/),
    ).toBeVisible();

    // Voice input unsupported fallback check
    await page.evaluate(() => {
      delete window.SpeechRecognition;
      delete window.webkitSpeechRecognition;
    });
    await page.getByRole("button", { name: "Voice input" }).click();
    await expect(
      page.getByText(/Speech Recognition not supported/i),
    ).toBeVisible();

    // Invalid file ID guard (must not spin forever or crash)
    await page.goto(`${baseUrl}/file/nonexistent-id-123`);
    await expect(page.getByText("Document not found")).toBeVisible();

    // Mobile responsiveness check
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${baseUrl}/dashboard`);
    await expect(page.getByText("Nexcript").first()).toBeVisible();

    // Light & Dark Theme Toggle check
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Logout
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page).toHaveURL(/\/login/);

    expect(pageErrors).toEqual([]);
  });
});

test("registration, upload, preview and temporary session outage", async ({
  page,
}) => {
  const root = process.env.E2E_BASE_URL || "http://127.0.0.1:4173";
  await setupApiMocks(page);
  await page.goto(root + "/register");
  for (const [name, value] of Object.entries({
    name: "Sample Student",
    email: "student@example.com",
    password: "Password123!",
    confirmPassword: "Password123!",
  })) {
    await page.fill("input[name=" + name + "]", value);
  }
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/login/);
  await page.fill('input[name="email"]', "student@example.com");
  await page.fill('input[name="password"]', "Password123!");
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto(root + "/upload");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "uploaded-doc.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4"),
    });
  await page.getByRole("button", { name: "Upload File", exact: true }).click();
  await expect(page.getByText("uploaded-doc.pdf").first()).toBeVisible();
  await page.goto(root + "/preview/" + SAMPLE_FILE_ID);
  await expect(
    page.getByRole("link", { name: "Open PDF Preview" }),
  ).toHaveAttribute("href", /^blob:/);
  await page.route("**/api/history", (route) =>
    route.fulfill({
      status: 503,
      json: { message: "Session verification unavailable." },
    }),
  );
  const outage = page.waitForResponse((response) => response.status() === 503);
  await page.goto(root + "/files");
  await outage;
  await expect(page.getByText("Failed to load files").first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("token"))).toBe(
    "mock-jwt-token",
  );
  await expect(page).toHaveURL(/\/files/);
});

test("document progress handles failure, retry and completion", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.addInitScript(() => {
    localStorage.setItem("token", "local-test");
    localStorage.setItem("userInfo", "{}");
  });
  const doc = "**/api/documents/" + SAMPLE_FILE_ID;
  await page.route(doc, (route) =>
    route.fulfill({
      json: {
        _id: SAMPLE_FILE_ID,
        title: "Fixture",
        processing: { state: "failed", reason: "Check source" },
      },
    }),
  );
  await page.route(doc + "/retry", (route) =>
    route.fulfill({ status: 202, json: { state: "queued", stage: "queued" } }),
  );
  await page.route(doc + "/status", (route) =>
    route.fulfill({
      json: { processing: { state: "complete", coverage: 100, ocrPages: 1 } },
    }),
  );
  await page.goto(
    (process.env.E2E_BASE_URL || "http://127.0.0.1:4173") +
      "/file/" +
      SAMPLE_FILE_ID,
  );
  await page.getByText("Retry processing").click();
  await expect(page.getByText(/Processing · queued/)).toBeVisible();
  await expect(page.getByText(/Readable pages · 100%/)).toBeVisible();
});

test("reindex status and citation link target a protected PDF page", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.addInitScript(() => {
    localStorage.setItem("token", "local-test");
    localStorage.setItem("userInfo", "{}");
  });
  const doc = "**/api/documents/" + SAMPLE_FILE_ID;
  await page.route(doc, (route) =>
    route.fulfill({
      json: {
        _id: SAMPLE_FILE_ID,
        title: "Notes.pdf",
        fileType: "pdf",
        canIndex: true,
        processing: { state: "complete" },
        indexing: { state: "failed" },
      },
    }),
  );
  await page.route(doc + "/reindex", (route) =>
    route.fulfill({ status: 202, json: { state: "queued" } }),
  );
  await page.route(doc + "/status", (route) =>
    route.fulfill({
      json: { processing: { state: "complete" }, indexing: { state: "ready" } },
    }),
  );
  const root = process.env.E2E_BASE_URL || "http://127.0.0.1:4173";
  await page.goto(root + "/file/" + SAMPLE_FILE_ID);
  await page.getByText("Index document", { exact: true }).click();
  await expect(page.getByText("Document search ready")).toBeVisible();
  await page.route("**/api/chat/" + SAMPLE_FILE_ID, (route) =>
    route.fulfill({
      json: [
        {
          sender: "ai",
          text: "A greeting [1]",
          citations: [
            {
              document: SAMPLE_FILE_ID,
              title: "Notes.pdf",
              page: 2,
              excerpt: "HELLO WORLD",
            },
          ],
        },
      ],
    }),
  );
  await page.goto(root + "/chat/" + SAMPLE_FILE_ID);
  await expect(page.getByText("HELLO WORLD")).toBeVisible();
  await page.getByRole("link", { name: /Notes.pdf/ }).click();
  await expect(
    page.getByRole("link", { name: /Open PDF Preview/ }),
  ).toHaveAttribute("href", /^blob:.*#page=2$/);
});
