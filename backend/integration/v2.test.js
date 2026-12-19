import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { createApp } from "../server.js";
import client from "../config/groq.js";
import { migrateStudy } from "../scripts/migrate-study-v1.js";
import { Review, Note } from "../models/Study.js";
import Quiz from "../models/QuizResult.js";
import Run from "../models/Research.js";
import Upload from "../models/Upload.js";
import Chat from "../models/Chat.js";
import { Message, Conversation } from "../models/Conversation.js";
import { migrate } from "../scripts/migrate-v2.js";
import { buildTextPdf } from "../tests/fixture.js";

test("isolated replica set, real auth, GridFS, migration, scoring, concurrency and cleanup", async (t) => {
  process.env.NODE_ENV = "test";
  process.env.DOCUMENT_WORKER = "0";
  process.env.JWT_SECRET = randomUUID();
  process.env.STORAGE_BACKEND = "gridfs";
  await mongoose.connect(
    "mongodb://127.0.0.1:27288/nexcript_test_" +
      randomUUID() +
      "?replicaSet=rsTest",
    { serverSelectionTimeoutMS: 5000 },
  );
  process.env.FRONTEND_URL = "http://127.0.0.1:4173";
  const server = createApp().listen(
    process.env.REHEARSE ? 5000 : 0,
    "127.0.0.1",
  );
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    await mongoose.disconnect();
  });
  const credentials = { email: "test@example.com", password: randomUUID() };
  let token;
  async function request(path, method = "GET", body, status = 200) {
    const form = body instanceof FormData;
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method,
        body: form ? body : JSON.stringify(body),
        headers: {
          ...(form ? {} : { "Content-Type": "application/json" }),
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
      },
    );
    assert.ok(r.headers.get("x-request-id"));
    if (r.status !== status)
      assert.fail(path + " " + r.status + " " + (await r.text()));
    if (
      r.status === 204 ||
      r.headers.get("content-type")?.includes("text/plain")
    )
      return;
    if (r.headers.get("content-type")?.includes("ndjson"))
      return (await r.text())
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
    if (r.headers.get("content-type").includes("pdf"))
      return Buffer.from(await r.arrayBuffer());
    return r.json();
  }
  await request(
    "auth/register",
    "POST",
    { ...credentials, name: "Student" },
    201,
  );
  token = (await request("auth/login", "POST", credentials)).token;
  const original = token;
  const form = new FormData();
  const pdf = buildTextPdf([
    "Nexcript verifies all document processing and quiz results.",
    "",
  ]);
  form.append(
    "pdf",
    new Blob([pdf], { type: "application/pdf" }),
    "sample.pdf",
  );
  const { upload } = await request("upload/pdf", "POST", form, 201);
  const id = upload._id,
    doc = "documents/" + id;
  assert.equal(upload.processing.coverage, 50);
  assert.equal((await request(doc + "/status")).processing.state, "partial");
  assert.deepEqual(await request(doc + "/preview"), pdf);
  assert.equal((await request("history?limit=1"))[0].extractedText, undefined);
  assert.equal((await request("documents"))[0].storageId, undefined);
  assert.match((await request(doc + "/content")).extractedText, /Nexcript/);
  await request(doc, "PATCH", { title: "Safe.pdf", user: id }, 400);
  await request(doc, "PATCH", { title: "Safe.pdf" });
  const other = { ...credentials, email: "second@example.com" };
  await request("auth/register", "POST", { ...other, name: "Other" }, 201);
  token = (await request("auth/login", "POST", other)).token;
  const foreign = token;
  for (const path of [
    doc,
    doc + "/content",
    doc + "/preview",
    doc + "/status",
    "chat/" + id,
  ])
    await request(path, "GET", undefined, 404);
  token = original;
  await Chat.create({
    fileId: id,
    messages: [
      { sender: "user", text: "old" },
      { sender: "ai", text: "answer" },
    ],
  });
  const chat = "chat/" + id;
  assert.equal((await request(chat))[0].text, "old");
  assert.equal((await migrate()).candidates, 1);
  assert.equal(await Conversation.countDocuments(), 0);
  assert.equal((await migrate(true)).copied, 1);
  assert.equal((await migrate(true)).copied, 0);
  client.chat.completions.create = async () => ({
    choices: [{ message: { content: "sample answer" } }],
  });
  const turn = { question: "What is this?", requestId: randomUUID() };
  await Promise.all([request(chat, "POST", turn), request(chat, "POST", turn)]);
  assert.equal(
    (await request(chat + "?limit=2&page=2"))[1].text,
    "sample answer",
  );
  assert.equal((await request("conversations"))[0].count, 4);
  assert.equal(
    (await request("ai/summary/" + id, "POST", {})).summaryStatus,
    "partial",
  );
  client.chat.completions.create = async () => ({
    choices: [
      {
        message: {
          content: JSON.stringify([
            { question: "A or B?", options: ["A", "B"], answer: "A" },
          ]),
        },
      },
    ],
  });
  assert.equal((await migrateStudy()).legacy, 1);
  await migrateStudy(true);
  await migrateStudy(true);
  const folder = await request("workspace/folders", "POST", {
    name: "Research",
  });
  await request("workspace/folders", "POST", { name: "RESEARCH" }, 409);
  await request("workspace/move/" + id, "PATCH", { folder: folder._id });
  assert.equal(
    (await request("workspace/library?q=Safe&folder=" + folder._id)).total,
    1,
  );
  const thread = await request("workspace/threads/" + id, "POST", {
    name: "Study",
  });
  token = foreign;
  await request("workspace/folders/" + folder._id, "DELETE", undefined, 404);
  await request(chat + "/" + thread._id, "GET", undefined, 404);
  token = original;
  await request("workspace/folders/" + folder._id, "DELETE");
  assert.equal((await request("workspace/library?folder=none")).total, 1);
  const previous = client.chat.completions.create;
  client.chat.completions.create = async function* () {
    yield { choices: [{ delta: { content: "First " } }] };
    yield {
      choices: [{ delta: { content: "answer" }, finish_reason: "stop" }],
    };
  };
  const events = await request(chat, "POST", {
    ...turn,
    stream: true,
    thread: thread._id,
  });
  assert.deepEqual(
    events.map((e) => e.type),
    ["started", "delta", "delta", "citations", "complete"],
  );
  assert.equal(
    (await request(chat + "/" + thread._id))[1].text,
    "First answer",
  );
  assert.equal((await request(chat)).length, 4);
  client.chat.completions.create = async function* () {
    yield { choices: [{ delta: { content: "unfinished" } }] };
  };
  assert.equal(
    (
      await request(chat, "POST", { ...turn, stream: true, thread: thread._id })
    ).at(-1).type,
    "error",
  );
  assert.equal((await request(chat + "/" + thread._id)).length, 2);
  let cancelSeen;
  const cancelled = new Promise((resolve) => {
    cancelSeen = resolve;
  });
  client.chat.completions.create = async function* (_options, { signal }) {
    yield { choices: [{ delta: { content: "Partial" } }] };
    await new Promise((resolve) => {
      if (signal.aborted) return resolve();
      signal.addEventListener("abort", resolve, { once: true });
    });
    cancelSeen();
  };
  const ctrl = new AbortController();
  const startStream = performance.now();
  const streaming = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/" + chat,
    {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question: "Cancel this",
        stream: true,
        thread: thread._id,
        requestId: randomUUID(),
      }),
    },
  );
  const reader = streaming.body
    .pipeThrough(new TextDecoderStream())
    .getReader();
  let part = "";
  while (!part.includes("Partial")) {
    const next = await reader.read();
    assert.ok(!next.done);
    part += next.value;
  }
  console.log(
    "First streamed mock content ms",
    Math.round(performance.now() - startStream),
  );
  ctrl.abort();
  await Promise.race([
    cancelled,
    new Promise((_, reject) =>
      setTimeout(() => reject(Error("Cancellation timeout")), 3500).unref(),
    ),
  ]);
  assert.equal((await request(chat + "/" + thread._id)).length, 2);
  await request("workspace/threads/" + id + "/" + thread._id, "DELETE");
  client.chat.completions.create = previous;
  const { quiz, attemptId } = await request("quiz/" + id);
  assert.equal(quiz[0].answer, undefined);
  const body = { attemptId, fileId: id, answers: [{ id: 0, option: "A" }] };
  const save = (data, status = 201) =>
    request("quiz-results/save", "POST", data, status);
  token = foreign;
  await save(body, 404);
  token = original;
  await save({ ...body, score: 1 }, 400);
  await save({ ...body, answers: [{ id: 1, option: "A" }] }, 400);
  assert.equal((await save(body)).score, 1);
  assert.equal((await save(body)).score, 1);
  await save({ ...body, answers: [{ id: 0, option: "B" }] }, 400);
  const records = await request("quiz-results");
  assert.equal(records.length, 1);
  assert.equal(records[0].questions, undefined);
  assert.equal(records[0].state, "graded");
  await request("upload/save-notes", "POST", { fileId: id, aiNotes: "Notes" });
  assert.equal((await request(doc + "/content")).aiNotes, "Notes");
  assert.equal((await request("documents?limit=1&page=2")).length, 0);
  const preferences = { language: "Tanglish", goal: 4, zone: "Asia/Kolkata" };
  await request(
    "learning/preferences",
    "PUT",
    { ...preferences, zone: "Invalid/Zone" },
    400,
  );
  await request("learning/preferences", "PUT", preferences);
  const source = {
    file: id,
    from: 1,
    to: 1,
    language: "Tanglish",
    topic: "Nexcript",
  };
  const exam = {
    ...source,
    mode: "Assessment",
    minutes: 1,
    count: 1,
    difficulty: "moderate",
  };
  const mock = (items) => {
    client.chat.completions.create = async () => ({
      choices: [{ message: { content: JSON.stringify(items) } }],
    });
  };
  const quote = "Nexcript verifies";
  mock([
    {
      source: 1,
      quote,
      question: "Which tool?",
      answer: "Nexcript",
      options: ["Nexcript", "Other"],
      explanation: "Named in the passage.",
    },
  ]);
  const trial = await request("learning/exams", "POST", exam);
  assert.equal(trial.quiz[0].answer, undefined);
  const path = "learning/exams/" + trial.attemptId;
  assert.equal((await request(path)).questions[0].explanation, undefined);
  await save(
    {
      ...body,
      attemptId: trial.attemptId,
      answers: [{ id: 0, option: "Nexcript" }],
    },
    400,
  );
  const pick = { revision: 0, finish: false, choices: ["Nexcript"] };
  await request(path, "PATCH", { ...pick, score: 1 }, 400);
  await request(path, "PATCH", pick);
  await request(path, "PATCH", pick, 409);
  assert.equal((await request(path)).questions[0].choice, "Nexcript");
  const finish = { ...pick, revision: 1, finish: true };
  assert.equal((await request(path, "PATCH", finish)).score, 1);
  assert.equal(
    (await request(path, "PATCH", finish)).questions[0].source.excerpt,
    quote,
  );
  const practice = await request("learning/exams", "POST", {
    ...exam,
    mode: "Practice",
  });
  const practicePath = "learning/exams/" + practice.attemptId;
  assert.equal(
    (await request(practicePath, "PATCH", pick)).questions[0].answer,
    "Nexcript",
  );
  await request(practicePath, "PATCH", { ...finish, choices: ["Other"] }, 409);
  const expired = await request("learning/exams", "POST", exam);
  await Quiz.updateOne({ _id: expired.attemptId }, { deadline: new Date(0) });
  const timeout = await request(
    "learning/exams/" + expired.attemptId,
    "PATCH",
    { ...pick, finish: true },
  );
  assert.equal(timeout.unanswered, 1);
  assert.equal(timeout.score, 0);
  mock([
    {
      source: 1,
      quote,
      question: "Nexcript verifies.",
      answer: "True",
      options: ["True", "False"],
      explanation: "Named in the passage.",
    },
  ]);
  const binary = await request("learning/exams", "POST", {
    ...exam,
    format: "boolean",
  });
  assert.deepEqual(binary.quiz[0].options, ["True", "False"]);
  assert.equal(binary.quiz[0].answer, undefined);
  mock([{ source: 1, quote, text: "Nexcript verification." }]);
  const note = await request("learning/notes", "POST", {
    ...source,
    title: "Unit 1",
  });
  assert.equal(
    (await request("learning/notes", "POST", { ...source, title: "Unit 1" }))
      ._id,
    note._id,
  );
  mock([{ source: 1, quote, question: "Tool?", answer: "Nexcript" }]);
  await request("flashcards/" + id);
  const card = (await request("learning/cards/" + id))[0]._id;
  const review = {
    file: id,
    card,
    key: randomUUID(),
    version: 0,
    outcome: "Good",
  };
  const result = await request("learning/reviews", "POST", review);
  assert.equal(result.interval, 3);
  assert.equal(
    (await request("learning/reviews", "POST", review))._id,
    result._id,
  );
  await request(
    "learning/reviews",
    "POST",
    { ...review, key: randomUUID() },
    409,
  );
  for (const url of ["workspace/library", "learning/dashboard"]) {
    const start = performance.now();
    const data = await request(url);
    console.log(
      url,
      Math.round(performance.now() - start),
      "ms",
      Buffer.byteLength(JSON.stringify(data)),
      "bytes",
    );
    if (url === "learning/dashboard") {
      assert.equal(data.streak.current, 1);
      assert.equal(data.total, 3);
      assert.equal(data.language, "Tanglish");
      assert.equal(data.topics[0].status, "Insufficient data");
    }
  }
  token = foreign;
  await request(path, "GET", undefined, 404);
  await request("learning/cards/" + id, "GET", undefined, 404);
  await request("learning/notes/" + note._id, "DELETE", undefined, 404);
  assert.equal((await request("learning/dashboard")).total, 0);
  token = original;
  const decision = { file: id, key: "sample", state: "done" };
  await request("learning/decisions", "PUT", decision);
  assert.equal(
    (await request("learning/dashboard")).decisions[0].state,
    "done",
  );
  token = foreign;
  await request("learning/decisions", "PUT", decision, 404);
  token = original;
  const research = "research";
  await Run.createIndexes();
  const d2 = await Upload.create({
    user: (await Upload.findById(id)).user,
    fileType: "pdf",
    title: "Alternate",
    fileUrl: "fixture.pdf",
    extractedText: "Nexcript verifies a different workflow.",
  });
  const ask = {
    key: randomUUID(),
    files: [id, String(d2._id)],
    mode: "compare",
    question: "Nexcript verifies",
    criteria: "Nexcript",
  };
  const before = client.chat.completions.create;
  client.chat.completions.create = async () => ({
    usage: { prompt_tokens: 90, completion_tokens: 40 },
    choices: [
      {
        message: {
          content: JSON.stringify([
            {
              kind: "similarity",
              text: "Both mention verification.",
              sources: [
                { id: 1, quote: "Nexcript verifies" },
                { id: 2, quote: "Nexcript verifies" },
              ],
            },
          ]),
        },
      },
    ],
  });
  const report = await request(research, "POST", ask);
  if (process.env.REHEARSE)
    await (await import("./rehearse.js")).rehearse(request, token, id);
  console.log(
    "Comparison ms",
    report.durationMs,
    report.steps.map((s) => s.name),
  );
  assert.equal(report.result.findings[0].citations.length, 2);
  assert.equal((await request(research, "POST", ask))._id, report._id);
  await request(research, "POST", { ...ask, question: "other" }, 409);
  token = foreign;
  await request(research + "/" + ask.key, "GET", undefined, 404);
  await request(research, "POST", { ...ask, key: randomUUID() }, 404);
  token = original;
  client.chat.completions.create = async () => ({
    choices: [
      { message: { content: "Recall helps you revisit earlier mistakes." } },
    ],
  });
  const planRun = await request(research, "POST", {
    ...ask,
    mode: "plan",
    explain: true,
    key: randomUUID(),
  });
  assert.match(planRun.result.explanation, /Recall/);
  assert.equal(planRun.result.schedule.length, 5);
  await request(
    "research/" + planRun.key + "/save",
    "POST",
    { confirm: false },
    400,
  );
  assert.ok(
    (
      await request("research/" + planRun.key + "/save", "POST", {
        confirm: true,
      })
    ).savedAt,
  );
  client.chat.completions.create = async () => {
    throw Error("unavailable");
  };
  const degraded = await request(research, "POST", {
    ...ask,
    key: randomUUID(),
    mode: "synthesis",
  });
  assert.equal(degraded.status, "partial");
  assert.equal(degraded.result.extra.length, 2);
  const halt = randomUUID();
  let entered;
  const started = new Promise((resolve) => {
    entered = resolve;
  });
  client.chat.completions.create = (_, opts) =>
    new Promise((_, reject) => {
      entered();
      opts.signal.addEventListener("abort", () => reject(Error()), {
        once: true,
      });
    });
  const running = request(research, "POST", { ...ask, key: halt });
  await Promise.race([
    started,
    new Promise((_, reject) =>
      setTimeout(() => reject(Error("provider not reached")), 4000).unref(),
    ),
  ]);
  await request("research/" + halt + "/cancel", "POST", {});
  assert.equal((await running).status, "cancelled");
  await Upload.updateOne(
    { _id: d2._id },
    { extractedText: "Different source" },
  );
  assert.equal((await request("research/" + ask.key)).status, "stale");
  await request("research/" + ask.key, "DELETE", { confirm: true });
  client.chat.completions.create = before;
  await Upload.deleteOne({ _id: d2._id });
  await request(doc, "DELETE");
  assert.equal(await Run.countDocuments(), 0);
  assert.equal(await Note.countDocuments(), 0);
  assert.equal(await Review.countDocuments(), 0);
  assert.equal(await Message.countDocuments(), 0);
  assert.equal(await Chat.countDocuments(), 0);
  assert.equal(await Conversation.countDocuments(), 0);
  await request("auth/logout", "POST", {}, 204);
  await request("history", "GET", undefined, 401);
});
