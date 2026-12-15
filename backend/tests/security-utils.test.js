import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  normalizeUploadPath,
  resolveSafeUploadPath,
  UPLOADS_ROOT,
} from "../utils/safePath.js";
import {
  detectFileTypeBySignature,
  isAllowedExtension,
  getImageDimensions,
  safeUnlink,
} from "../utils/fileValidation.js";
import {
  extractJsonFromLLM,
  validateQuizItems,
  validateFlashcards,
  withRetryAndTimeout,
  sanitizePromptText,
} from "../utils/aiHelpers.js";
import { createSemaphore } from "../utils/concurrency.js";

describe("safePath helpers", () => {
  it("normalizes Windows and POSIX paths to uploads/<filename>", () => {
    assert.equal(
      normalizeUploadPath("uploads\\123-file.pdf"),
      "uploads/123-file.pdf"
    );
    assert.equal(
      normalizeUploadPath("/var/app/uploads/test.png"),
      "uploads/test.png"
    );
  });

  it("blocks path traversal and null bytes", () => {
    assert.equal(resolveSafeUploadPath("../../.env"), null);
    assert.equal(resolveSafeUploadPath("uploads/../../secret.txt"), null);
    assert.equal(resolveSafeUploadPath("uploads/test.pdf\0.png"), null);
  });

  it("resolves valid relative upload path strictly inside UPLOADS_ROOT", () => {
    const resolved = resolveSafeUploadPath("uploads/sample.pdf");
    assert.ok(resolved);
    assert.ok(resolved.startsWith(UPLOADS_ROOT));
  });
});

describe("fileValidation helpers", () => {
  it("validates extensions accurately", () => {
    assert.equal(isAllowedExtension("doc.PDF"), true);
    assert.equal(isAllowedExtension("photo.jpeg"), true);
    assert.equal(isAllowedExtension("script.exe"), false);
    assert.equal(isAllowedExtension("shell.sh"), false);
  });

  it("detects valid PDF, PNG, JPEG signatures and rejects spoofed files", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-ra-test-"));
    const pdfFile = path.join(tmpDir, "valid.pdf");
    const pngFile = path.join(tmpDir, "valid.png");
    const jpgFile = path.join(tmpDir, "valid.jpg");
    const spoofFile = path.join(tmpDir, "spoof.pdf");

    try {
      fs.writeFileSync(pdfFile, Buffer.from("%PDF-1.7\ncontent"));
      fs.writeFileSync(
        pngFile,
        Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00,
          0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x64, 0x00, 0x00,
          0x00, 0x32,
        ])
      );
      fs.writeFileSync(jpgFile, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]));
      fs.writeFileSync(spoofFile, Buffer.from("not actually a pdf file"));

      assert.equal(detectFileTypeBySignature(pdfFile), "pdf");
      assert.equal(detectFileTypeBySignature(pngFile), "image");
      assert.equal(detectFileTypeBySignature(jpgFile), "image");
      assert.equal(detectFileTypeBySignature(spoofFile), null);

      const dims = getImageDimensions(pngFile);
      assert.deepEqual(dims, { width: 100, height: 50 });
    } finally {
      [pdfFile, pngFile, jpgFile, spoofFile].forEach(safeUnlink);
      fs.rmdirSync(tmpDir);
    }
  });
});

describe("aiHelpers", () => {
  it("parses plain JSON, fenced JSON, and prose-wrapped JSON", () => {
    const plain = extractJsonFromLLM('[{"question":"Q","answer":"A"}]');
    assert.equal(plain.length, 1);

    const fenced = extractJsonFromLLM(
      '```json\n[{"question":"Q2","answer":"A2"}]\n```'
    );
    assert.equal(fenced[0].question, "Q2");

    const prose = extractJsonFromLLM(
      'Here are the flashcards:\n[{"question":"Q3","answer":"A3"}]\nEnjoy!'
    );
    assert.equal(prose[0].answer, "A3");

    assert.throws(() => extractJsonFromLLM("not json at all"));
  });

  it("validates quiz and flashcard structures", () => {
    const quiz = validateQuizItems([
      { question: "2+2?", options: ["3", "4"], answer: "4" },
    ]);
    assert.equal(quiz.length, 1);
    assert.throws(() => validateQuizItems([{ question: "bad" }]));

    const cards = validateFlashcards([{ question: "Q", answer: "A" }]);
    assert.equal(cards.length, 1);
    assert.throws(() => validateFlashcards([]));
  });

  it("retries transient 429 errors and never retries permanent 401 errors", async () => {
    let transientCalls = 0;
    const result = await withRetryAndTimeout(
      async () => {
        transientCalls += 1;
        if (transientCalls === 1) {
          const err = new Error("Rate limit");
          err.status = 429;
          throw err;
        }
        return "ok";
      },
      { maxRetries: 2, baseDelayMs: 10, timeoutMs: 1000 }
    );
    assert.equal(result, "ok");
    assert.equal(transientCalls, 2);

    let authCalls = 0;
    await assert.rejects(
      withRetryAndTimeout(
        async () => {
          authCalls += 1;
          const err = new Error("Unauthorized");
          err.status = 401;
          throw err;
        },
        { maxRetries: 2, baseDelayMs: 10, timeoutMs: 1000 }
      )
    );
    assert.equal(authCalls, 1);
  });

  it("times out slow operations", async () => {
    await assert.rejects(
      withRetryAndTimeout(
        () => new Promise((resolve) => setTimeout(resolve, 200)),
        { maxRetries: 0, timeoutMs: 25 }
      ),
      /timed out/i
    );
  });

  it("bounds and strips null bytes from prompt text", () => {
    assert.equal(sanitizePromptText("hello\0world", 5), "hello");
  });
});

describe("concurrency semaphore", () => {
  it("caps concurrent executions", async () => {
    const sem = createSemaphore(2);
    let current = 0;
    let maxSeen = 0;

    await Promise.all(
      Array.from({ length: 6 }, () =>
        sem.run(async () => {
          current += 1;
          maxSeen = Math.max(maxSeen, current);
          await new Promise((r) => setTimeout(r, 20));
          current -= 1;
        })
      )
    );

    assert.equal(maxSeen, 2);
  });
});
