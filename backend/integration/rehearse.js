import mongoose from "mongoose";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import Upload from "../models/Upload.js";
export async function rehearse(request, token, id) {
  const db = mongoose.connection.db,
    name = db.databaseName;
  assert.match(name, /^nexcript_test_[a-f0-9-]+$/);
  const user = (await Upload.findById(id)).user;
  const stats = (
    await Upload.find({ user })
      .sort({ createdAt: -1 })
      .explain("executionStats")
  ).executionStats;
  console.log(
    "query keys/docs/returned",
    stats.totalKeysExamined,
    stats.totalDocsExamined,
    stats.nReturned,
  );
  const samples = [],
    start = performance.now(),
    cpu = process.cpuUsage();
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let i = 0; i < 4; i++) {
        const t = performance.now();
        await request(i % 2 ? "learning/dashboard" : "workspace/library");
        samples.push(performance.now() - t);
      }
    }),
  );
  samples.sort((a, b) => a - b);
  console.log(
    "16 reads at concurrency 4, p50 p95 total ms",
    samples[7],
    samples[15],
    performance.now() - start,
    process.cpuUsage(cpu),
    process.memoryUsage().rss,
  );
  const dir = mkdtempSync(tmpdir() + "/nx-"),
    uri = "mongodb://127.0.0.1:27288/",
    archive = "--archive=" + dir + "/dump";
  const restored = mongoose.connection.getClient().db(name + "_copy");
  try {
    const before = performance.now();
    execFileSync("mongodump", [
      "--uri=" + uri + name + "?replicaSet=rsTest",
      archive,
      "--quiet",
    ]);
    execFileSync("mongorestore", [
      "--uri=" + uri + "?replicaSet=rsTest",
      archive,
      "--nsFrom=" + name + ".*",
      "--nsTo=" + name + "_copy.*",
      "--quiet",
    ]);
    const collections = await db.collections();
    let docs = 0;
    for (const c of collections) {
      const other = restored.collection(c.collectionName);
      const digest = async (coll) => {
        const h = createHash("sha256");
        for await (const doc of coll.find().sort({ _id: 1 }))
          h.update(JSON.stringify(doc));
        return h.digest("hex");
      };
      assert.equal(await digest(c), await digest(other));
      assert.deepEqual(
        (await c.indexes()).map((i) => i.name).sort(),
        (await other.indexes()).map((i) => i.name).sort(),
      );
      docs += await c.countDocuments();
    }
    console.log(
      "restored collections/documents/ms",
      collections.length,
      docs,
      performance.now() - before,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const { chromium } =
    await import("../../frontend/node_modules/playwright/index.mjs");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addInitScript((t) => {
      localStorage.setItem("token", t);
      localStorage.setItem("userInfo", '{"name":"Student"}');
    }, token);
    await page.goto("http://127.0.0.1:4173/research");
    await page
      .getByText("Alternate", { exact: false })
      .first()
      .waitFor({ timeout: 10000 });
    (await page
      .getByText("Both mention verification.", { exact: true })
      .count()) ||
      (await page
        .locator("button")
        .filter({ hasText: /Nexcript verifies/i })
        .last()
        .click({ timeout: 4000 }));
    await page
      .getByText("Both mention verification.", { exact: true })
      .first()
      .waitFor({ timeout: 5000 });
    console.log("real API research history browser passed");
  } finally {
    await browser.close();
  }
}
