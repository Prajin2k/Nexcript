const day = 86400000;
export function localDay(date, zone) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function shift(date, days) {
  return new Date(Date.parse(date) + day * days).toISOString().slice(0, 10);
}
export function streaks(days, today) {
  const dates = [...new Set(days)].sort();
  let longest = 0,
    run = 0,
    prev;
  for (const date of dates) {
    run = prev && shift(prev, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = date;
  }
  return {
    current: prev && prev >= shift(today, -1) ? run : 0,
    longest,
    days: dates.length,
  };
}
export function schedule(previous, outcome, today) {
  const last = previous?.interval || 0;
  const late = previous?.due
    ? Math.max(0, (Date.parse(today) - Date.parse(previous.due)) / day)
    : 0;
  const n = late > last ? Math.ceil(last / 2) : last;
  const interval = Math.min(
    365,
    {
      Again: 1,
      Hard: Math.max(2, Math.ceil(n * 1.2)),
      Good: Math.max(3, n * 2),
      Easy: Math.max(5, n * 3),
    }[outcome],
  );
  if (!Number.isInteger(interval)) throw Error("Unknown review outcome");
  return {
    interval,
    reviews: (previous?.reviews || 0) + 1,
    due: shift(today, interval),
    outcome,
    version: (previous?.version || 0) + 1,
    lapses: (previous?.lapses || 0) + Number(outcome === "Again"),
  };
}
export function topicOf(source) {
  const text = source?.excerpt?.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!text) return null;
  return (
    text
      .replace(/^(?:chapter|unit|section)\s+[\d.IVX]+\s*[:.\-–]?\s*/i, "")
      .replace(/^#+\s*/, "")
      .split(/[.:;!?]/)[0]
      .split(" ")
      .slice(0, 6)
      .join(" ")
      .slice(0, 72)
      .trim() || null
  );
}
export function topics(attempts, decisions = []) {
  const labels = new Map(
    decisions
      .filter((d) => d.state === "label")
      .map((d) => [d.file + ":" + d.key, d.alias]),
  );
  const map = new Map();
  for (const a of attempts) {
    if (a.state !== "graded" || !a.submittedAt) continue;
    for (const [i, q] of (a.questions || []).entries()) {
      const original = q.topic || topicOf(q.source);
      const label = labels.get(a.file + ":topic:" + original) || original;
      if (!label || !a.answers?.[i]?.option) continue;
      const key =
        a.file +
        "-" +
        label.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ");
      let t = map.get(key);
      if (!t) {
        t = {
          label,
          originals: new Set(),
          file: a.file,
          page: q.source?.page,
          correct: 0,
          total: 0,
          sessions: new Set(),
          recent: [],
          last: a.submittedAt,
        };
        map.set(key, t);
      }
      const ok = q.answer === a.answers[i].option;
      t.originals.add(original);
      t.total++;
      t.correct += Number(ok);
      t.sessions.add(String(a._id));
      if (t.recent.length < 5) t.recent.push(ok);
    }
  }
  return [...map.values()].map((t) => {
    const accuracy = Math.round((100 * t.correct) / t.total),
      mistakes = t.recent.filter((v) => !v).length;
    const status =
      t.total < 3 || t.sessions.size < 2
        ? "Insufficient data"
        : accuracy < 60 && mistakes >= 2
          ? "Weak"
          : accuracy >= 80 && mistakes <= 1
            ? "Strong"
            : "Developing";
    return {
      ...t,
      originals: [...t.originals],
      sessions: t.sessions.size,
      accuracy,
      status,
      mistakes,
    };
  });
}
