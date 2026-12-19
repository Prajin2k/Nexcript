import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { createApp } from "../server.js";
import client from "../config/groq.js";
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
  const server = createApp().listen(0, "127.0.0.1");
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
  const folder = await request("workspace/folders", "POST", {
    name: "Research",
  });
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
  await request(doc, "DELETE");
  assert.equal(await Message.countDocuments(), 0);
  assert.equal(await Chat.countDocuments(), 0);
  assert.equal(await Conversation.countDocuments(), 0);
  await request("auth/logout", "POST", {}, 204);
  await request("history", "GET", undefined, 401);
});
