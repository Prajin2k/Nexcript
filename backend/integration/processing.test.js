import Redis from "ioredis";
import { connection } from "../config/queue.js";
import { migrateSearch } from "../scripts/migrate-search-v1.js";
import Chunk from "../models/Chunk.js";
import client from "../config/groq.js";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { createCanvas } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";
import mongoose from "mongoose";
import { createApp } from "../server.js";
import { start, execute } from "../worker.js";
import { producer, closeQueue } from "../config/queue.js";
import { reconcile } from "../services/jobs.js";
import Upload from "../models/Upload.js";
import { buildTextPdf } from "../tests/fixture.js";
test(
  "real Redis delivery, duplicates, recovery, OCR, controls and isolation",
  { timeout: 90000 },
  async (t) => {
    Object.assign(process.env, {
      NODE_ENV: "test",
      EMBED_PROVIDER: "",
      VECTOR_SEARCH: "local",
      DOCUMENT_WORKER: "1",
      REDIS_URL: "redis://127.0.0.1:16379/12",
      JWT_SECRET: randomUUID(),
      STORAGE_BACKEND: "gridfs",
    });
    await mongoose.connect(
      "mongodb://127.0.0.1:27288/worker_" + randomUUID() + "?replicaSet=rsTest",
      { serverSelectionTimeoutMS: 5000 },
    );
    await Upload.init();
    const server = createApp().listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    let worker, token;
    t.after(async () => {
      server.close();
      await worker?.close();
      await closeQueue();
      await mongoose.disconnect();
    });
    async function api(url, method = "GET", body, status = 200) {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + url,
        {
          method,
          body,
          headers: {
            Authorization: "Bearer " + token,
            ...(typeof body === "string"
              ? { "Content-Type": "application/json" }
              : {}),
          },
        },
      );
      assert.equal(r.status, status, url);
      return r.headers.get("content-type")?.includes("json")
        ? r.json()
        : r.arrayBuffer();
    }
    async function account() {
      const data = JSON.stringify({
        name: "Example",
        email: randomUUID() + "@example.com",
        password: randomUUID(),
      });
      await api("auth/register", "POST", data, 201);
      const { email, password } = JSON.parse(data);
      return (
        await api("auth/login", "POST", JSON.stringify({ email, password }))
      ).token;
    }
    token = await account();
    const owner = token;
    const pdf = await PDFDocument.create();
    pdf.addPage().drawText("Readable native text for the first page.");
    const c = createCanvas(640, 140),
      ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 640, 140);
    ctx.fillStyle = "black";
    ctx.font = "60px sans-serif";
    ctx.fillText("HELLO WORLD", 36, 92);
    const png = c.toBuffer("image/png");
    pdf.addPage([640, 140]).drawImage(await pdf.embedPng(png));
    const bytes = await pdf.save();
    const submit = (data = bytes, status = 202, image = false) => {
      const f = new FormData();
      f.append(
        "pdf",
        new Blob([data], { type: image ? "image/png" : "application/pdf" }),
        image ? "test.png" : "test.pdf",
      );
      return api("upload/pdf", "POST", f, status);
    };
    // Simulate unavailable Redis before accepting work. Only the MongoDB outbox survives.
    const endpoint = process.env.REDIS_URL;
    process.env.REDIS_URL = "redis://127.0.0.1:1";
    const outage = await submit(
      buildTextPdf(["Recover this stored PDF after Redis reconnects."]),
    );
    await sleep(100);
    await closeQueue();
    process.env.REDIS_URL = endpoint;
    assert.equal(
      (await Upload.findById(outage.upload._id)).processing.state,
      "queued",
    );
    const started = performance.now();
    const [a, b] = await Promise.all([submit(), submit()]);
    const id = a.upload._id,
      path = "documents/" + id;
    assert.equal(id, b.upload._id);
    console.log(
      "concurrent acceptance ms",
      Math.round(performance.now() - started),
    );
    await api("ai/summary/" + id, "POST", "{}", 409);
    token = await account();
    await api(path + "/cancel", "POST", "{}", 404);
    token = owner;
    process.env.JOB_CAPACITY = "1";
    await submit(buildTextPdf(["overflow"]), 503);
    delete process.env.JOB_CAPACITY;
    await api(path + "/cancel", "POST", "{}");
    await api(path + "/retry", "POST", "{}", 202);
    await api(path + "/retry", "POST", "{}", 409);
    const redis = new Redis(connection());
    assert.equal(await redis.ping(), "PONG");
    await redis.quit();
    await sleep(200);
    const key = (await Upload.findById(id)).work.key;
    await (await producer().getJob(key))?.remove();
    worker = start();
    await worker.waitUntilReady();
    await reconcile();
    async function waitFor(doc, state) {
      for (let i = 0; i < 150; i++) {
        const d = await Upload.findById(doc).select("+pages");
        if (d.processing.state === state) return d;
        if (d.processing.state === "failed")
          assert.fail(JSON.stringify(d.processing));
        await sleep(150);
      }
      assert.fail(
        "timed out " + JSON.stringify((await Upload.findById(doc)).processing),
      );
    }
    await waitFor(outage.upload._id, "complete");
    const ready = await waitFor(id, "complete");
    assert.equal(ready.pages[1].number, 2);
    assert.equal(ready.pages[1].method, "ocr");
    assert.match(ready.extractedText, /HELLO WORLD/i);
    assert.ok((await api(path + "/thumbnail")).byteLength);
    assert.ok((await submit(bytes, 200)).duplicate);
    console.log(
      "mixed PDF elapsed ms / process peak KiB",
      Math.round(performance.now() - started),
      process.resourceUsage().maxRSS,
    );
    await worker.close();
    const bad = await submit(Buffer.from("%PDF-invalid"));
    worker = start();
    await waitFor(bad.upload._id, "failed");
    const image = await submit(png, 202, true);
    assert.ok(
      (await waitFor(image.upload._id, "complete")).processing.hasThumbnail,
    );
    const big = await submit(
      buildTextPdf(
        Array.from(
          { length: 100 },
          (_, i) => "Chapter " + i + " explains the advanced algorithm.",
        ),
      ),
    );
    const startTime = performance.now();
    await api("health");
    console.log("health ms", performance.now() - startTime);
    assert.equal((await waitFor(big.upload._id, "complete")).pages.length, 100);
    const disposable = await submit(
      buildTextPdf(
        Array.from(
          { length: 130 },
          (_, i) => "Long running extraction for cancellation " + i,
        ),
      ),
    );
    const delId = disposable.upload._id;
    for (let n = 0; n < 300; n++) {
      if ((await Upload.findById(delId)).processing.state === "running") break;
      await sleep(5);
    }
    assert.equal((await Upload.findById(delId)).processing.state, "running");
    await api("documents/" + delId, "DELETE");
    await sleep(100);
    assert.equal(await Upload.findById(delId), null);
    const transient = await submit(
      buildTextPdf(["Missing storage simulates a temporary fault."]),
    );
    const tid = transient.upload._id;
    await waitFor(tid, "complete");
    const fault = await Upload.findById(tid);
    const data = { id: tid, user: String(fault.user), key: randomUUID() };
    await Upload.updateOne(
      { _id: tid },
      {
        $set: {
          storageId: null,
          fileUrl: "uploads/nonexistent.pdf",
          storageBackend: "local",
          work: { key: data.key, slot: 0, kind: "processing", attempts: 0 },
        },
      },
    );
    for (let i = 0; i < 3; i++)
      await assert.rejects(execute({ name: "processing", data }));
    assert.equal((await Upload.findById(tid)).processing.state, "failed");
    process.env.EMBED_PROVIDER = "local";
    assert.equal((await migrateSearch()).queued, 0);
    await migrateSearch(true);
    await migrateSearch(true);
    const indexed = async (file) => {
      for (let i = 0; i < 180; i++) {
        const d = await Upload.findById(file);
        if (d.indexing.state === "ready") return d;
        if (d.indexing.state === "failed") assert.fail(d.indexing.reason);
        await sleep(150);
      }
      assert.fail("index timeout");
    };
    await api(path + "/reindex", "POST", "{}", 202);
    const first = await indexed(id);
    assert.equal(first.indexing.total, 2);
    await api(path + "/reindex", "POST", "{}", 202);
    assert.equal((await indexed(id)).indexing.reused, 2);
    assert.equal(await Chunk.countDocuments({ file: id }), 2);
    client.chat.completions.create = async (opts) => {
      const prompt = opts.messages[0].content;
      const quote = "HELLO WORLD";
      const content = prompt.includes("claims")
        ? [{ source: 1, text: "A greeting.", quote }]
        : prompt.includes("quiz generator")
          ? [
              {
                question: "Greeting?",
                options: ["HELLO WORLD", "Bye"],
                answer: "HELLO WORLD",
                source: 2,
                quote,
              },
            ]
          : [
              {
                question: "Greeting?",
                answer: "HELLO WORLD",
                source: 2,
                quote,
              },
            ];
      return { choices: [{ message: { content: JSON.stringify(content) } }] };
    };
    const chat = "chat/" + id,
      ask = JSON.stringify({ question: "HELLO WORLD" });
    const answer = await api(chat, "POST", ask);
    assert.equal(answer.mode, "grounded");
    assert.equal(answer.citations[0].page, 2);
    assert.equal((await api(chat))[1].citations[0].page, 2);
    const quizMock = client.chat.completions.create;
    client.chat.completions.create = async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify([
              {
                kind: "finding",
                text: "A greeting.",
                sources: [{ id: 1, quote: "HELLO WORLD" }],
              },
            ]),
          },
        },
      ],
    });
    const research = await api(
      "research",
      "POST",
      JSON.stringify({
        mode: "answer",
        question: "HELLO WORLD",
        files: [id],
        key: randomUUID(),
      }),
    );
    assert.equal(research.result.findings[0].citations[0].page, 2);
    assert.deepEqual(
      research.steps.map((s) => s.name),
      ["search", "synthesize", "verify"],
    );
    client.chat.completions.create = quizMock;
    const q = await api("quiz/" + id);
    assert.equal(q.quiz[0].answer, undefined);
    assert.equal((await api("flashcards/" + id)).flashcards[0].source.page, 2);
    client.chat.completions.create = async () => ({
      choices: [{ message: { content: "Combined study notes." } }],
    });
    await api("ai/summary/" + id, "POST", "{}", 202);
    let summary;
    for (let i = 0; i < 40; i++) {
      summary = await api(path + "/summary");
      if (summary.summaryJob.state === "ready") break;
      await sleep(150);
    }
    assert.deepEqual(summary.summaryJob.pages, [1, 2]);
    assert.equal(summary.summaryStatus, "complete");
    token = await account();
    await api(chat, "POST", ask, 404);
    await api(path + "/thumbnail", "GET", undefined, 404);
    await api(path + "/reindex", "POST", "{}", 404);
    token = owner;
    const begin = performance.now();
    await api("documents/" + big.upload._id + "/reindex", "POST", "{}", 202);
    assert.equal((await indexed(big.upload._id)).indexing.total, 100);
    console.log("100 chunks index ms", performance.now() - begin);
    const auto = await submit(
      buildTextPdf([
        "Automatic indexing validates the complete worker pipeline.",
      ]),
    );
    assert.equal((await indexed(auto.upload._id)).indexing.total, 1);
    const migrated = await migrateSearch(true, true);
    assert.ok(migrated.queued > 0);
    await indexed(image.upload._id);
    await api(path, "DELETE");
    assert.equal(await Chunk.countDocuments({ file: id }), 0);
    await execute({
      name: "processing",
      data: { id, user: String(ready.user), key },
    });
    assert.equal(await Upload.findById(id), null);
  },
);
