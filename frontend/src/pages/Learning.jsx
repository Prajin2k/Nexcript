import { useState, useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { FiBookOpen, FiClock, FiCheckCircle } from "react-icons/fi";
import { useRead, update } from "../services/queries";
import API from "../services/api";
import "../styles/desk.css";
const base = "/learning/",
  langs = ["English", "Tamil", "Tanglish"];
const to = (file, tab, extra = {}) =>
  "/learn/" + file + "?" + new URLSearchParams({ tab, ...extra });
function Languages({ value }) {
  return (
    <label>
      Language{" "}
      <select name="language" defaultValue={value}>
        {langs.map((l) => (
          <option key={l}>{l}</option>
        ))}
      </select>
    </label>
  );
}
function Pager({ p, set, total, limit }) {
  return (
    total > limit && (
      <footer>
        <button disabled={p === 1} onClick={() => set(p - 1)}>
          Previous
        </button>
        {p}
        <button disabled={p * limit >= total} onClick={() => set(p + 1)}>
          Next
        </button>
      </footer>
    )
  );
}
export default function Learning() {
  const { id } = useParams(),
    [params] = useSearchParams(),
    [p, set] = useState(1);
  const summary = useRead(base + "dashboard", { staleTime: 3000 }),
    files = useRead("/workspace/library?page=" + p, { enabled: !id }),
    doc = useRead("/documents/" + id, { enabled: !!id });
  const d = summary.data;
  if (!d || (id && !doc.data))
    return (
      <p role="status">
        {summary.error || doc.error
          ? "Study data unavailable. Check access and refresh."
          : "Loading study activity…"}
      </p>
    );
  const tab = params.get("tab") || "Overview";
  return (
    <section className="desk learn">
      <header>
        <h1>{id ? doc.data.title : "Your learning"}</h1>
        {id && (
          <>
            <Link to="/learn">Overview</Link>
            <Link to={"/workspace/" + id}>Workspace</Link>
          </>
        )}
      </header>
      {id ? (
        <>
          <nav className="tools">
            {["Overview", "Review", "Exam", "Notes"].map((t) => (
              <Link
                key={t}
                aria-current={tab === t ? "page" : undefined}
                to={to(id, t)}
              >
                {t}
              </Link>
            ))}
          </nav>
          {tab === "Review" ? (
            <Cards
              key={id + params.toString()}
              file={id}
              d={d}
              card={params.get("card")}
            />
          ) : tab === "Exam" && params.get("attempt") ? (
            <Exam
              key={params.get("attempt")}
              file={id}
              attempt={params.get("attempt")}
            />
          ) : ["Notes", "Exam"].includes(tab) ? (
            <Create
              key={id + params.toString()}
              file={id}
              doc={doc.data}
              d={d}
              exam={tab === "Exam"}
            />
          ) : (
            <Overview d={d} file={id} />
          )}
        </>
      ) : (
        <>
          <Overview d={d} />
          <h2>Choose a document</h2>
          {files.error ? (
            "Documents unavailable."
          ) : files.isPending ? (
            "Loading documents…"
          ) : files.data.total === 0 ? (
            <Link to="/upload">Upload your first study material</Link>
          ) : (
            files.data.items.map((f) => (
              <article className="tools" key={f._id}>
                <Link className="grow" to={"/learn/" + f._id}>
                  <FiBookOpen /> {f.title}
                </Link>
                <Link to={to(f._id, "Review")}>Review</Link>
                <Link to={to(f._id, "Exam")}>Exam</Link>
                <Link to={to(f._id, "Notes")}>Notes</Link>
              </article>
            ))
          )}
          <Pager p={p} set={set} total={files.data?.total} limit={12} />
        </>
      )}
    </section>
  );
}
function Overview({ d, file }) {
  const [msg, warn] = useState(""),
    [hidden, dismiss] = useState([]);
  const filter = (a) => !file || a.file === file;
  const title = (id) => d.files.find((f) => f._id === id)?.title || "Document";
  const topics = d.topics.filter(filter),
    schedule = d.cards.filter(filter),
    due = schedule.filter((s) => s.due <= d.today);
  const suggestions = [
    ...due.map((s) => [
      s._id + "-" + s.version,
      to(s.file, "Review", { card: s.card }),
      "Review " + title(s.file),
      s.due < d.today ? "Overdue since " + s.due : "Due today",
      s.file,
    ]),
    ...d.pending
      .filter(filter)
      .map((a) => [
        a._id,
        to(a.file, "Exam", { attempt: a._id }),
        "Resume " + title(a.file),
        "Unfinished " + a.mode,
        a.file,
      ]),
    ...topics
      .filter((t) => t.status === "Weak")
      .map((t) => [
        t.file + t.label + t.last,
        to(t.file, "Exam", { topic: t.originals?.[0] || t.label }),
        "Practice " + t.label,
        t.mistakes + " recent mistakes",
        t.file,
      ]),
  ];
  const action = suggestions.find(
    (s) =>
      !hidden.includes(s[0]) &&
      !d.decisions?.some((v) => v.key === s[0] && v.file === s[4]),
  );
  async function mark(state) {
    try {
      await update("put", base + "decisions", {
        key: action[0],
        file: action[4],
        state,
      });
      dismiss([...hidden, action[0]]);
    } catch {
      warn("Could not save this choice.");
    }
  }
  async function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await update("put", base + "preferences", {
        ...data,
        goal: Number(data.goal),
      });
      warn("Preferences saved.");
    } catch {
      warn("Check the timezone and daily goal.");
    }
  }
  async function move(s) {
    const date = prompt("Next review date (YYYY-MM-DD)", s.due);
    if (date)
      try {
        await update("patch", base + "schedule/" + s._id, {
          version: s.version,
          due: date,
        });
      } catch {
        warn("Choose today or a future date, then retry.");
      }
  }
  return (
    <>
      {!file && (
        <>
          <div className="stats">
            {[
              ["Daily goal", d.completed + " / " + d.goal],
              ["Current streak", d.streak.current + " days"],
              ["Longest streak", d.streak.longest + " days"],
              ["Correct answers", d.total ? d.correct + " / " + d.total : "—"],
            ].map(([label, v]) => (
              <div key={label}>
                <small>{label}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <details>
            <summary>
              Study preferences · {d.language} · {d.zone}
            </summary>
            <form className="tools" onSubmit={save}>
              <Languages value={d.language} />
              <label>
                Timezone{" "}
                <input
                  required
                  name="zone"
                  defaultValue={d.zone}
                  list="zones"
                />
              </label>
              <datalist id="zones">
                {Intl.supportedValuesOf("timeZone").map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </datalist>
              <label>
                Daily activities{" "}
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  name="goal"
                  defaultValue={d.goal}
                />
              </label>
              <button>Save preferences</button>
            </form>
          </details>
        </>
      )}
      <div role="status">
        {msg}
        {d.limited &&
          " Recent scores and reviews shown. Streaks include all retained activity."}
      </div>
      {action ? (
        <aside className="next tools">
          <FiCheckCircle />
          <div className="grow">
            <strong>{action[2]}</strong>
            <br />
            {action[3]}
          </div>
          <Link to={action[1]}>Start</Link>
          <button onClick={() => mark("done")}>Done</button>
          <button onClick={() => mark("dismissed")}>Dismiss</button>
        </aside>
      ) : (
        <p className="next">
          {d.activity.length
            ? "No more suggestions for now."
            : "Start with a quiz or review a flashcard to see your progress."}
        </p>
      )}
      <div className="columns">
        <div>
          <h2>Topic performance</h2>
          <small>
            At least 3 answers across 2 sessions for a rating. Labels come from
            source text.{" "}
            {d.earliest && "Activity retained since " + d.earliest + "."}
          </small>
          {topics.length === 0 ? (
            <p>No graded topic evidence yet.</p>
          ) : (
            topics.map((t) => (
              <article key={t.file + t.label}>
                <Link
                  to={to(t.file, "Notes", {
                    topic: t.originals?.[0] || t.label,
                  })}
                >
                  {t.label}
                </Link>{" "}
                · {t.status}
                {t.originals?.map((original) => (
                  <button
                    key={original}
                    onClick={async () => {
                      const alias = window
                        .prompt(
                          "Label for " +
                            original +
                            ". Use the same label to combine topics in this document.",
                          t.label,
                        )
                        ?.trim();
                      if (!alias) return;
                      try {
                        await update("put", base + "decisions", {
                          file: t.file,
                          key: "topic:" + original,
                          state: "label",
                          alias,
                        });
                      } catch {
                        warn("Use a short topic label of up to 80 characters.");
                      }
                    }}
                  >
                    Edit label · {original}
                  </button>
                ))}
                <progress
                  aria-label={t.label + " accuracy"}
                  value={t.correct}
                  max={t.total}
                />
                {t.correct}/{t.total} correct · {t.sessions} sessions ·{" "}
                {t.mistakes} misses in last {t.recent.length}
                <br />
                <small>
                  {title(t.file)} {t.page ? "· Page " + t.page : ""} ·{" "}
                  {new Date(t.last).toLocaleDateString("en-IN", {
                    timeZone: d.zone,
                  })}
                </small>
              </article>
            ))
          )}
        </div>
        <div>
          <h2>Revision schedule</h2>
          <small>
            {due.length} due or overdue · {d.today}
          </small>
          {!schedule.length && <p>Review a card to set its next date.</p>}
          {schedule.map((s) => (
            <article key={s._id}>
              <Link to={to(s.file, "Review", { card: s.card })}>
                {title(s.file)}
              </Link>
              <br />
              <FiClock />{" "}
              {s.due < d.today
                ? "Overdue"
                : s.due === d.today
                  ? "Today"
                  : "Upcoming"}{" "}
              · {s.due} <button onClick={() => move(s)}>Reschedule</button>
            </article>
          ))}
        </div>
      </div>
      <h2>Recent activity</h2>
      {d.activity.filter(filter).map((a, i) => (
        <article className="tools" key={i}>
          <Link
            className="grow"
            to={
              a.id && a.type !== "Quiz"
                ? to(a.file, "Exam", { attempt: a.id })
                : "/learn/" + a.file
            }
          >
            {title(a.file)}
          </Link>
          {a.type} {a.total ? a.score + "/" + a.total : ""}{" "}
          <small>
            {new Date(a.date).toLocaleDateString("en-IN", { timeZone: d.zone })}
          </small>
        </article>
      ))}
    </>
  );
}
function Cards({ file, d, card }) {
  const cards = useRead(base + "cards/" + file);
  const [selected, pick] = useState(card),
    [open, reveal] = useState(false),
    [msg, warn] = useState(""),
    [busy, set] = useState(false),
    [translation, show] = useState("");
  const list = cards.data || [],
    c = list.find((x) => x._id === selected) || list[0];
  function select(id) {
    pick(id);
    reveal(false);
    show("");
  }
  async function rate(outcome) {
    set(true);
    try {
      const result = await update("post", base + "reviews", {
        file,
        card: c._id,
        version: c.state?.version || 0,
        key: crypto.randomUUID(),
        outcome,
      });
      warn("Saved. Next review " + result.due);
      select(list[(list.indexOf(c) + 1) % list.length]._id);
    } catch {
      warn("Check your review history before retrying.");
      await cards.refetch();
    } finally {
      set(false);
    }
  }
  async function translate() {
    set(true);
    try {
      show(
        (
          await API.post("/ai/translate", {
            text: c.answer,
            language: d.language,
          })
        ).data.translation,
      );
    } catch {
      warn("Translation unavailable.");
    } finally {
      set(false);
    }
  }
  return (
    <>
      <h2>Flashcard review</h2>
      {cards.isPending ? (
        "Loading cards…"
      ) : cards.error ? (
        "Cards unavailable."
      ) : !c ? (
        <Link to={"/flashcards/" + file}>
          Generate flashcards from this document
        </Link>
      ) : (
        <>
          <select
            aria-label="Choose flashcard"
            disabled={busy}
            value={c._id}
            onChange={(e) => select(e.target.value)}
          >
            {list.map((x, i) => (
              <option key={x._id} value={x._id}>
                Card {i + 1} · {x.state?.due || "New"}
              </option>
            ))}
          </select>
          <article className="review">
            <small>
              {c.state
                ? "Due " +
                  c.state.due +
                  " · " +
                  c.state.lapses +
                  " lapses · " +
                  (c.state.reviews || 0) +
                  " reviews"
                : "First review"}
            </small>
            <h2>{c.question}</h2>
            <label>
              Short answer for self-review (optional, ungraded)
              <textarea
                key={c._id + "-" + c.state?.version}
                maxLength={1500}
                readOnly={open}
              />
            </label>
            {!open ? (
              <button className="primary" onClick={() => reveal(true)}>
                Reveal answer
              </button>
            ) : (
              <>
                <p>{c.answer}</p>
                <Source file={file} source={c.source} />
                {d.language !== "English" &&
                  (translation ? (
                    <p>{translation}</p>
                  ) : (
                    <button disabled={busy} onClick={translate}>
                      Translate to {d.language}
                    </button>
                  ))}
                <p>How well did you recall it?</p>
                {["Again", "Hard", "Good", "Easy"].map((v) => (
                  <button key={v} disabled={busy} onClick={() => rate(v)}>
                    {v}
                  </button>
                ))}
              </>
            )}
          </article>
        </>
      )}
      <p role="status">{msg}</p>
    </>
  );
}
function Source({ file, source: s }) {
  return s?.excerpt ? (
    <blockquote>
      <q>{s.excerpt}</q>{" "}
      <Link to={"/workspace/" + file + (s.page ? "?page=" + s.page : "")}>
        {s.page ? "Page " + s.page : "Source"}
      </Link>
    </blockquote>
  ) : null;
}
function Create({ file, doc, d, exam }) {
  const [params, setParams] = useSearchParams(),
    [busy, set] = useState(false),
    [msg, warn] = useState(""),
    [p, paginate] = useState(1);
  const notes = useRead(base + "notes?file=" + file + "&page=" + p, {
    enabled: !exam,
  });
  const max = Math.max(1, Math.min(150, doc.processing?.totalPages || 1));
  async function submit(e) {
    e.preventDefault();
    set(true);
    warn("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    for (const k of ["from", "to", "count", "minutes"])
      if (k in data) data[k] = Number(data[k]);
    if (!data.topic.trim()) delete data.topic;
    try {
      const result = await update("post", base + (exam ? "exams" : "notes"), {
        ...data,
        file,
      });
      if (exam) setParams({ tab: "Exam", attempt: result.attemptId });
      else {
        paginate(1);
        warn("Saved in study notes.");
      }
    } catch (e) {
      warn(
        e.response?.status === 409
          ? "Check the page range and exact topic, or request fewer questions."
          : "Could not verify generated content. Try again.",
      );
    } finally {
      set(false);
    }
  }
  return (
    <>
      <h2>{exam ? "Exam preparation" : "Unit and topic notes"}</h2>
      <p>
        Uses selected passages from up to eight pages.{" "}
        {doc.processing?.totalPages
          ? ""
          : "Page mapping unavailable. Only the first text section is used."}
      </p>
      <form className="settings" onSubmit={submit}>
        {!exam && (
          <label>
            Unit or note title
            <input name="title" maxLength={80} required placeholder="Unit 1" />
          </label>
        )}
        <label>
          Exact topic (optional)
          <input
            maxLength={80}
            name="topic"
            defaultValue={params.get("topic") || ""}
          />
        </label>
        <label>
          First page
          <input
            name="from"
            required
            type="number"
            min="1"
            max={max}
            defaultValue={1}
          />
        </label>
        <label>
          Last page
          <input
            name="to"
            required
            type="number"
            min="1"
            max={max}
            defaultValue={max}
          />
        </label>
        <Languages value={d.language} />
        {exam && (
          <>
            <label>
              Question format
              <select name="format">
                <option value="mcq">Multiple choice</option>
                <option value="boolean">True or false</option>
              </select>
            </label>
            <label>
              Mode
              <select name="mode">
                <option>Practice</option>
                <option>Assessment</option>
              </select>
            </label>
            <label>
              Difficulty
              <select name="difficulty">
                <option>easy</option>
                <option>moderate</option>
                <option>hard</option>
              </select>
            </label>
            <label>
              Questions
              <input
                type="number"
                name="count"
                min="1"
                max="10"
                defaultValue="5"
                required
              />
            </label>
            <label>
              Minutes (0 for untimed)
              <input
                type="number"
                name="minutes"
                defaultValue={0}
                min="0"
                max="180"
                required
              />
            </label>
          </>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Generating…" : exam ? "Start exam" : "Generate and save"}
        </button>
      </form>
      <p role="status">{msg}</p>
      {!exam && (
        <>
          <h2>Saved notes</h2>
          {notes.isPending
            ? "Loading…"
            : notes.error
              ? "Unable to open notes."
              : notes.data.items.map((n) => (
                  <details key={n._id}>
                    <summary>
                      {n.title} · {n.language}
                      {n.partial ? " · Partial coverage" : ""}
                      {!!n.skipped?.length && (
                        <span>
                          {" "}
                          · Pages without citations {n.skipped.join(", ")}
                        </span>
                      )}
                    </summary>
                    {n.sections.map((s, i) => (
                      <article key={i}>
                        <p>{s.text}</p>
                        <Source source={s} file={file} />
                      </article>
                    ))}
                    <button
                      onClick={async () => {
                        if (confirm("Delete this note?"))
                          try {
                            await update("delete", base + "notes/" + n._id);
                          } catch {
                            warn("Delete failed.");
                          }
                      }}
                    >
                      Delete note
                    </button>
                  </details>
                ))}
          <Pager p={p} set={paginate} total={notes.data?.total} limit={10} />
        </>
      )}
    </>
  );
}
function Exam({ attempt, file }) {
  const path = base + "exams/" + attempt,
    q = useRead(path, { staleTime: 0 }),
    a = q.data;
  const [busy, set] = useState(false),
    [error, warn] = useState(""),
    [now, tick] = useState(Date.now),
    [pending, select] = useState(null);
  const done = a?.state === "graded";
  const seconds = a?.deadline
    ? Math.max(0, Math.ceil((Date.parse(a.deadline) - now) / 1000))
    : null;
  useEffect(() => {
    if (!a?.deadline || done) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [a?.deadline, done]);
  if (!a || a.file !== file)
    return <p>{q.isPending ? "Loading attempt…" : "Attempt unavailable."}</p>;
  async function save(finish, i, choice) {
    select({ i, choice });
    set(true);
    warn("");
    try {
      await update("patch", path, {
        choices: a.questions.map((row, j) =>
          j === i ? choice : row.choice || "",
        ),
        revision: a.revision,
        finish,
      });
    } catch {
      await q.refetch();
      warn("Answer may not have saved. Check your choices and retry.");
    } finally {
      set(false);
      select(null);
    }
  }
  return (
    <>
      <h2>{done ? "Results · " + a.score + " / " + a.total : a.mode}</h2>
      {done ? (
        <p>
          {a.incorrect} incorrect · {a.unanswered} unanswered. AI explanations
          are based on selected passages.
        </p>
      ) : (
        <p>
          {seconds === null
            ? "Untimed"
            : seconds === 0
              ? "Time expired. Submit to grade saved answers."
              : seconds + " seconds left"}{" "}
          · {busy ? "Saving…" : "Selections save automatically."}
        </p>
      )}
      {!done && a.mode === "Practice" && (
        <p>Practice locks each choice and shows its explanation immediately.</p>
      )}
      {done && (
        <ul>
          {[...new Set(a.questions.map((q) => q.topic || "Unclassified"))].map(
            (topic) => {
              const rows = a.questions.filter(
                (q) => (q.topic || "Unclassified") === topic,
              );
              return (
                <li key={topic}>
                  {topic} · {rows.filter((q) => q.choice === q.answer).length}/
                  {rows.length} correct
                </li>
              );
            },
          )}
        </ul>
      )}
      {a.questions.map((item, i) => (
        <fieldset
          key={i}
          disabled={done || busy || seconds === 0 || !!item.answer}
        >
          <legend>
            {i + 1}. {item.question}
          </legend>
          {item.options.map((v) => (
            <label key={v}>
              <input
                type="radio"
                name={"q" + i}
                checked={
                  (pending?.i === i ? pending.choice : item.choice) === v
                }
                onChange={() => save(false, i, v)}
              />{" "}
              {v}
            </label>
          ))}
          {item.answer && (
            <article>
              <strong>
                {item.choice === item.answer
                  ? "Correct"
                  : item.choice
                    ? "Incorrect"
                    : "Unanswered"}{" "}
                · {item.topic || "Source"}
              </strong>
              <p>Answer — {item.answer}</p>
              {item.explanation}
              <Source file={file} source={item.source} />
            </article>
          )}
        </fieldset>
      ))}
      <p role="alert">{error}</p>
      {!done && (
        <button
          className="primary"
          disabled={busy}
          onClick={() => confirm("Submit and lock your answers?") && save(true)}
        >
          Submit answers
        </button>
      )}
    </>
  );
}
