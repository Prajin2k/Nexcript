import test from "node:test";
import assert from "node:assert/strict";
import {
  localDay,
  schedule,
  topics,
  streaks,
  topicOf,
} from "../services/learning.js";
test("calendar dates survive leap days, timezone changes and duplicate activity", () => {
  const at = new Date("2024-02-29T19:00:00Z");
  assert.equal(localDay(at, "Asia/Kolkata"), "2024-03-01");
  assert.equal(localDay(at, "UTC"), "2024-02-29");
  assert.deepEqual(
    streaks(["2024-02-28", "2024-02-29", "2024-02-29"], "2024-03-01"),
    { days: 2, current: 2, longest: 2 },
  );
  assert.equal(streaks([], "2024-03-01").current, 0);
});
test("spaced review intervals use actual study day and a bounded interval", () => {
  for (const [outcome, n] of Object.entries({
    Again: 1,
    Hard: 2,
    Good: 3,
    Easy: 5,
  }))
    assert.equal(schedule(null, outcome, "2026-01-01").interval, n);
  assert.equal(schedule({ interval: 300 }, "Easy", "2026-01-01").interval, 365);
  assert.equal(
    schedule({ interval: 7 }, "Again", "2026-01-31").due,
    "2026-02-01",
  );
  assert.throws(() => schedule(null, "invalid", "2026-01-01"));
});
test("weak indicators require repeated evidence across graded sessions", () => {
  const a = {
    file: "a",
    state: "graded",
    submittedAt: new Date(),
    questions: [{ source: { excerpt: "Trees: branches" }, answer: "A" }],
    answers: [{ option: "B" }],
  };
  assert.equal(topicOf(null), null);
  assert.equal(topics([{ ...a, state: "unverified" }]).length, 0);
  assert.equal(topics([a, a, a])[0].status, "Insufficient data");
  assert.equal(topics([a, a, { ...a, _id: 1 }])[0].status, "Weak");
  assert.equal(topics([a, { ...a, file: "b" }]).length, 2);
});
test("late reviews shorten the next interval and equivalent headings share labels", () => {
  assert.equal(
    schedule({ interval: 10, due: "2026-01-01" }, "Good", "2026-01-22")
      .interval,
    10,
  );
  assert.equal(topicOf({ excerpt: "Unit IV: Trees: branches" }), "Trees");
  assert.equal(
    streaks(
      Array.from({ length: 700 }, (_, i) =>
        new Date(i * 86400000).toISOString().slice(0, 10),
      ),
      "1971-12-01",
    ).longest,
    700,
  );
});
test("aliases merge labels within a document without changing graded evidence", () => {
  const attempt = {
    file: "doc",
    state: "graded",
    submittedAt: new Date(),
    questions: [
      { topic: "DB", answer: "A" },
      { topic: "Database", answer: "A" },
    ],
    answers: [{ option: "A" }, { option: "B" }],
  };
  const rows = topics(
    [attempt],
    [{ file: "doc", key: "topic:DB", state: "label", alias: "Database" }],
  );
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].originals, ["DB", "Database"]);
  assert.equal(attempt.questions[0].topic, "DB");
});
