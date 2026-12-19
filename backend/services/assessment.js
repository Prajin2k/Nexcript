import QuizResult from "../models/QuizResult.js";

export async function startAttempt(user, file, questions) {
  const attempt = await QuizResult.create({
    user,
    file,
    questions,
    total: questions.length,
    state: "pending",
  });
  return {
    attemptId: attempt._id,
    quiz: questions.map(({ question, options }, id) => ({
      id,
      question,
      options,
    })),
  };
}

export function grade(questions, answers) {
  if (!Array.isArray(answers) || answers.length !== questions.length)
    return null;
  let score = 0;
  for (const [id, q] of questions.entries()) {
    const item = answers[id];
    if (item?.id !== id || !q.options.includes(item.option)) return null;
    if (item.option === q.answer) score++;
  }
  return {
    score,
    incorrect: questions.length - score,
    percentage: Math.round((score * 100) / questions.length),
  };
}

export async function submitAttempt(user, file, _id, answers) {
  const key = { _id, user, file };
  const attempt = await QuizResult.findOne(key).select("+questions");
  if (!attempt?.questions?.length) return null;
  const result = grade(attempt.questions, answers);
  if (!result) return false;
  const saved = await QuizResult.findOneAndUpdate(
    { ...key, state: "pending" },
    { $set: { ...result, state: "graded", submittedAt: new Date(), answers } },
    { returnDocument: "after" },
  );
  const record =
    saved ||
    (await QuizResult.findOne({ ...key, state: "graded" }).select("+answers"));
  if (
    !record ||
    (!saved && !answers.every((a, i) => a.option === record.answers[i].option))
  )
    return false;
  return {
    attemptId: _id,
    score: record.score,
    total: record.total,
    percentage: record.percentage,
    incorrect: record.incorrect,
    submittedAt: record.submittedAt,
    sources: attempt.questions.map((q) => q.source),
    correctAnswers: attempt.questions.map((q) => q.answer),
  };
}
