import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiBookOpen, FiClock } from "react-icons/fi";
import API from "../services/api";
import { useRead } from "../services/queries";
import "../styles/desk.css";
const labels = {
  answer: "Ask",
  compare: "Compare",
  synthesis: "Synthesize",
  plan: "Study plan",
};
function Sources({ items }) {
  return items.map((s, i) => (
    <blockquote key={i}>
      <Link
        to={"/workspace/" + s.document + (s.page ? "?page=" + s.page : "")}
        state={{ citation: s }}
      >
        <FiBookOpen /> {s.title} {s.page ? " · Page " + s.page : ""}
      </Link>{" "}
      {s.method === "ocr" && "OCR · Check original"}
      <br />
      <q>{s.excerpt}</q>
    </blockquote>
  ));
}
export default function Research() {
  const [text, search] = useState(""),
    [q, filter] = useState(""),
    [page, paginate] = useState(1),
    [p, historyPage] = useState(1),
    [selected, pick] = useState([]),
    [mode, setMode] = useState("compare"),
    [run, set] = useState(),
    [busy, start] = useState(false),
    [msg, warn] = useState(""),
    [stage, step] = useState("");
  const current = useRef(),
    files = useRead(
      "/workspace/library?page=" + page + "&q=" + encodeURIComponent(q),
    ),
    history = useRead("/research?page=" + p, { staleTime: 0 }),
    preferences = useRead("/learning/preferences");
  useEffect(() => {
    const timer = setTimeout(() => {
      filter(text.trim());
      paginate(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => () => current.current?.abort(), []);
  function toggle(d) {
    pick(
      selected.some((s) => s._id === d._id)
        ? selected.filter((s) => s._id !== d._id)
        : [...selected, d],
    );
  }
  async function submit(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget)),
      key = crypto.randomUUID();
    if (values.explain) values.explain = true;
    if (!values.exam) delete values.exam;
    for (const k of ["minutes", "days"])
      if (k in values) values[k] = Number(values[k]);
    const c = new AbortController();
    current.current = c;
    c.key = key;
    set(null);
    warn("");
    start(true);
    step("Checking access");
    let polling = false;
    const timer = setInterval(async () => {
      if (polling || c.signal.aborted) return;
      polling = true;
      try {
        const { data } = await API.get("/research/" + key, {
          signal: c.signal,
        });
        if (current.current === c)
          step(
            data.steps.map((s) => s.name).join(" → ") || "Preparing sources",
          );
      } catch {
        /* Acceptance can precede the status record. */
      } finally {
        polling = false;
      }
    }, 2200);
    try {
      const { data } = await API.post(
        "/research",
        { ...values, mode, key, files: selected.map((s) => s._id) },
        { signal: c.signal },
      );
      set(data);
      historyPage(1);
    } catch (e) {
      warn(
        c.signal.aborted
          ? "Stopped. Check history for the final status."
          : e.response?.status === 409
            ? "Another run is active or your research limit has been reached."
            : "Research unavailable. Check your selection and try again.",
      );
    } finally {
      clearInterval(timer);
      c.abort();
      current.current = null;
      start(false);
      history.refetch();
    }
  }
  async function control(action, key) {
    warn("");
    try {
      if (action === "stop") {
        current.current?.abort();
        if (key) await API.post("/research/" + key + "/cancel");
        await history.refetch();
        return;
      }
      if (action === "open") {
        set((await API.get("/research/" + key)).data);
        return;
      }
      if (
        !confirm(
          action === "save"
            ? "Keep this study plan in your research history until you delete it? Existing review dates stay unchanged."
            : "Delete this research record and its saved plan permanently?",
        )
      )
        return;
      if (action === "save")
        set(
          (await API.post("/research/" + key + "/save", { confirm: true }))
            .data,
        );
      else {
        await API.delete("/research/" + key, { data: { confirm: true } });
        set(null);
      }
      await history.refetch();
    } catch {
      warn("This record is unavailable. Refresh history and retry.");
    }
  }
  const result = run?.result;
  return (
    <main className="desk learn research">
      <header>
        <h1>Research</h1>
        <Link to="/library">Library</Link>
      </header>
      <div className="research-grid">
        <section>
          <h2>Sources · {selected.length}/5</h2>
          <input
            type="search"
            maxLength={100}
            aria-label="Find sources"
            placeholder="Find sources"
            value={text}
            onChange={(e) => search(e.target.value)}
          />
          {files.error
            ? "Library unavailable."
            : files.isPending
              ? "Loading…"
              : !files.data.total
                ? "No matching documents."
                : files.data.items.map((d) => {
                    const checked = selected.some((s) => s._id === d._id);
                    return (
                      <label className="pick" key={d._id}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(d)}
                          disabled={busy || (!checked && selected.length >= 5)}
                        />{" "}
                        {d.title}
                        <small>
                          {d.processing?.state || "Legacy"} ·{" "}
                          {d.indexing?.state || "Keyword search"}
                        </small>
                      </label>
                    );
                  })}
          {files.data?.total > 12 && (
            <footer>
              <button disabled={page === 1} onClick={() => paginate(page - 1)}>
                Previous
              </button>
              <button
                disabled={page * 12 >= files.data.total}
                onClick={() => paginate(page + 1)}
              >
                More
              </button>
            </footer>
          )}
        </section>
        <section>
          <h2>Research question</h2>
          <div className="tools">
            {Object.entries(labels).map(([k, v]) => (
              <button
                disabled={busy}
                aria-pressed={mode === k}
                key={k}
                onClick={() => setMode(k)}
              >
                {v}
              </button>
            ))}
          </div>
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              <textarea
                name="question"
                aria-label="Research objective"
                placeholder={
                  mode === "plan"
                    ? "What do you want to study?"
                    : "What do you want to find out?"
                }
                required
                maxLength={800}
              />
              {mode === "compare" && (
                <label>
                  Compare by{" "}
                  <input
                    required
                    maxLength={160}
                    name="criteria"
                    defaultValue="Key concepts"
                  />
                </label>
              )}
              {mode === "plan" && (
                <div className="settings">
                  <label>
                    <input type="checkbox" name="explain" /> Explain this draft
                    with AI (shares goal and activity labels)
                  </label>
                  <label>
                    Minutes a day
                    <input
                      name="minutes"
                      type="number"
                      min="10"
                      max="240"
                      defaultValue={30}
                      required
                    />
                  </label>
                  <label>
                    Days
                    <input
                      name="days"
                      type="number"
                      min="1"
                      max="14"
                      defaultValue={5}
                      required
                    />
                  </label>
                  <label>
                    Exam date (optional)
                    <input name="exam" type="date" />
                  </label>
                </div>
              )}
              <div className="tools">
                {mode !== "plan" && (
                  <select
                    aria-label="Response language"
                    key={preferences.data?.language}
                    name="language"
                    defaultValue={preferences.data?.language || "English"}
                  >
                    {["English", "Tamil", "Tanglish"].map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                )}
                <button
                  className="primary"
                  disabled={selected.length < (mode === "compare" ? 2 : 1)}
                >
                  {mode === "plan" ? "Draft plan" : "Run research"}
                </button>
              </div>
            </fieldset>
          </form>
          {busy && (
            <button onClick={() => control("stop", current.current?.key)}>
              Stop research
            </button>
          )}
          <p role="status">{busy ? stage : msg}</p>
          <small>
            {mode === "compare" ? "Select at least two documents. " : ""}Only
            selected files are used. History expires after 30 days unless you
            save a plan.
          </small>
          {run && (
            <section>
              <h2>{run.question}</h2>
              <p>
                {run.status} · {run.steps?.length} steps ·{" "}
                {run.durationMs ?? "—"} ms
              </p>
              {run.status === "stale" && (
                <p>Sources changed. Run this question again.</p>
              )}
              {result?.warnings?.map((w) => (
                <p key={w}>{w}</p>
              ))}
              {result?.missing?.length > 0 && (
                <p>
                  {result.missing.length} sources returned no evidence. This
                  does not prove absence or disagreement.
                </p>
              )}
              {result?.findings?.length > 0 && (
                <>
                  <small>
                    AI interpretation · Check the exact quotations below.
                  </small>
                  <table>
                    <caption>Findings · {run.criteria}</caption>
                    <thead>
                      <tr>
                        <th>Finding</th>
                        <th>Evidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.findings.map((f, i) => (
                        <tr key={i}>
                          <td>
                            <strong>{f.kind}</strong>
                            <p>{f.text}</p>
                          </td>
                          <td>
                            <Sources items={f.citations} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              <Sources items={result?.extra || []} />
              {result?.explanation && <p>{result.explanation}</p>}
              {result?.schedule?.map((t) => (
                <article key={t.date}>
                  <Link to={"/learn/" + t.file}>
                    {t.date} · {t.minutes} min · {t.activity}
                  </Link>
                  <br />
                  {t.reason}
                </article>
              ))}
              {result?.schedule &&
                (run.savedAt ? (
                  "Plan saved"
                ) : (
                  <button onClick={() => control("save", run.key)}>
                    Save plan
                  </button>
                ))}
              <button onClick={() => control("delete", run.key)}>
                Delete record
              </button>
            </section>
          )}
        </section>
      </div>
      <h2>
        <FiClock /> History
      </h2>
      {history.error
        ? "History unavailable."
        : history.data?.items.map((r) => (
            <article key={r.key} className="tools">
              <button disabled={busy} onClick={() => control("open", r.key)}>
                {r.question}
              </button>
              {labels[r.mode]} · {r.savedAt ? "Saved" : r.status} ·{" "}
              {new Date(r.createdAt).toLocaleDateString()}
            </article>
          ))}
      <footer>
        <button disabled={p === 1} onClick={() => historyPage(p - 1)}>
          Previous
        </button>
        {p}
        <button
          disabled={!history.data || p * 10 >= history.data.total}
          onClick={() => historyPage(p + 1)}
        >
          Next
        </button>
      </footer>
    </main>
  );
}
