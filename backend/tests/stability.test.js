import test from "node:test";
import assert from "node:assert/strict";
import { createSemaphore } from "../utils/concurrency.js";
import { validateQuizItems, withRetryAndTimeout } from "../utils/aiHelpers.js";
import { grade } from "../services/assessment.js";
import { summaryResponse } from "../services/coverage.js";

test("queue rejects saturation, removes cancelled and expired waiters and recovers", async () => {
  const sem = createSemaphore(1, 1, 15, 500);
  let finish;
  const work = sem.run(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const ctrl = new AbortController();
  const pending = sem.run(() => 1, ctrl.signal);
  await assert.rejects(
    sem.run(() => 2),
    { statusCode: 503 },
  );
  ctrl.abort();
  await assert.rejects(pending, { name: "AbortError" });
  await assert.rejects(
    sem.run(() => 3),
    { statusCode: 503 },
  );
  finish();
  await work;
  assert.equal(sem.pendingCount, 0);
  assert.equal(await sem.run(() => 4), 4);
});
test("execution timeout aborts provider and releases capacity", async () => {
  const sem = createSemaphore(1, 1, 10, 10);
  let signal;
  await assert.rejects(
    sem.run((s) => {
      signal = s;
      return new Promise(() => {});
    }),
    { statusCode: 504 },
  );
  assert.ok(signal.aborted);
  assert.equal(sem.activeCount, 0);
});
test("limited provider retry and no retry on permanent failure", async () => {
  let count = 0;
  const fail = (status) => () => {
    count++;
    throw Object.assign(new Error(), { status });
  };
  await assert.rejects(
    withRetryAndTimeout(fail(429), { baseDelayMs: 1, maxRetries: 1 }),
  );
  assert.equal(count, 2);
  await assert.rejects(withRetryAndTimeout(fail(401)));
  assert.equal(count, 3);
});
test("rejects duplicate questions, invalid options and forged references", () => {
  const q = { question: "Which?", options: ["A", "B"], answer: "B" };
  for (const data of [
    [],
    [q, q],
    [{ ...q, answer: "C" }],
    [{ ...q, options: ["B", "b"] }],
    [q, {}],
  ])
    assert.throws(() => validateQuizItems(data));
  assert.equal(grade([q], [{ id: 1, option: "A" }]), null);
  assert.equal(grade([q], [{ id: 0, option: "C" }]), null);
  assert.equal(grade([q], [{ id: 0, option: "B" }]).score, 1);
});
test("unknown coverage and partial summaries are explicit", () => {
  assert.equal(summaryResponse({ summary: "legacy" }).summaryStatus, "unknown");
  assert.match(
    summaryResponse({ summaryStatus: "partial" }).warning,
    /Partial/,
  );
});
