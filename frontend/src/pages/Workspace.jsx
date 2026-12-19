import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  FiArrowUp,
  FiColumns,
  FiCopy,
  FiPlus,
  FiRotateCcw,
} from "react-icons/fi";
import BrandLogo from "../components/BrandLogo";
import API, { API_BASE_URL } from "../services/api";
import { useRead, update, cache } from "../services/queries";
import "../styles/desk.css";
const Reader = lazy(() => import("./Reader"));
const tools = {
  Summary: lazy(() => import("./SummaryPage")),
  Quiz: lazy(() => import("./QuizPage")),
  Flashcards: lazy(() => import("./FlashcardPage")),
};
const Toast = lazy(() => import("../components/DeferredToastContainer"));
const busy = (d) =>
  [d?.processing, d?.indexing].some((x) =>
    ["queued", "running"].includes(x?.state),
  );
export default function Workspace() {
  const { id } = useParams();
  return <Desk id={id} key={id} />;
}
function Desk({ id }) {
  const initial = useLocation().state?.citation;
  const [params, setParams] = useSearchParams();
  const tab = Object.hasOwn(tools, params.get("tool"))
      ? params.get("tool")
      : "Chat",
    thread = /^[a-f0-9]{24}$/.test(params.get("session"))
      ? params.get("session")
      : "";
  const [width, resize] = useState(
      () => Number(localStorage.getItem("nxSplit")) || 52,
    ),
    [collapsed, hide] = useState(
      () => !params.has("page") && localStorage.getItem("nxFold") === "1",
    ),
    [page, turn] = useState(() =>
      Math.max(1, Math.min(150, parseInt(params.get("page"), 10) || 1)),
    ),
    [source, cite] = useState(initial?.document === id ? initial : undefined),
    [mobile, show] = useState(
      () => params.has("page") && window.innerWidth <= 950,
    ),
    [error, warn] = useState(""),
    [current, start] = useState(false),
    [visited, visit] = useState([]);
  const [drafts, draft] = useState({}),
    [p, paginate] = useState(1);
  const ref = useRef();
  const doc = useRead("/documents/" + id, {
    refetchInterval: (q) => (busy(q.state.data) ? 3000 : false),
  });
  const path = "/workspace/threads/" + id;
  const sessions = useRead(path + "?page=" + p);
  const d = doc.data,
    processing = d?.processing,
    index = d?.indexing;
  const pending = [
    "queued",
    "running",
    "failed",
    "cancelled",
    "empty",
  ].includes(processing?.state);
  function switchTo(k, v) {
    const next = new URLSearchParams(params);
    next.set(k, v);
    setParams(next);
    show(false);
  }
  async function manage(action) {
    try {
      warn("");
      if (action === "delete") {
        if (!confirm("Permanently delete this conversation and its messages?"))
          return;
        await update("delete", path + "/" + thread);
        switchTo("session", "");
        return;
      }
      const name = prompt("Conversation name")?.trim();
      if (!name) return;
      const result = await update("post", path, {
        name,
        id: action === "rename" ? thread : undefined,
      });
      paginate(1);
      switchTo("session", result._id);
    } catch {
      warn("Could not change this conversation.");
    }
  }
  function open(s) {
    cite(s);
    if (s.page) {
      turn(s.page);
      hide(false);
      show(window.innerWidth <= 950);
      ref.current?.focus();
    }
  }
  useEffect(() => {
    if (!Object.values(drafts).some(Boolean) && !current) return;
    const guard = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [drafts, current]);
  if (!d)
    return (
      <div className="desk" role="status">
        {doc.error ? "Document unavailable." : "Opening workspace…"}{" "}
        <Link to="/library">Library</Link>
      </div>
    );
  return (
    <main className="desk work">
      <header>
        <Link to="/library" aria-label="Document library">
          <BrandLogo size="sm" />
        </Link>
        <h1>{d.title}</h1>
        <Link to={"/learn/" + id}>Study</Link>
        <Link to={"/file/" + id}>Details</Link>
        <button
          className="wide"
          onClick={() => {
            localStorage.setItem("nxFold", collapsed ? "0" : "1");
            hide(!collapsed);
          }}
        >
          <FiColumns /> {collapsed ? "Show reader" : "Expand tools"}
        </button>
      </header>
      <div className="status" role="status">
        Extraction · {processing?.state || "Legacy"}{" "}
        {processing?.visited != null && processing.totalPages
          ? " · " + processing.visited + "/" + processing.totalPages + " pages"
          : ""}
        · Index · {index?.state || (d.canIndex ? "Not indexed" : "Unavailable")}{" "}
        {index?.total ? (index.done ?? 0) + "/" + index.total : ""}{" "}
        {busy(d) && <progress aria-label="Processing" />}{" "}
        {processing?.warnings?.join(" ")} {error}
      </div>
      <nav className="tools">
        <button
          className="narrow"
          aria-pressed={mobile}
          onClick={() => show(true)}
        >
          Reader
        </button>
        {["Chat", ...Object.keys(tools)].map((k) => (
          <button
            key={k}
            aria-pressed={!mobile && k === tab}
            onClick={() => {
              visit((a) => [...new Set([...a, k])]);
              switchTo("tool", k);
            }}
          >
            {k}
          </button>
        ))}
        {!collapsed && (
          <input
            className="divider"
            type="range"
            aria-label="Reader width"
            min="32"
            max="68"
            value={width}
            onChange={(e) => {
              resize(+e.target.value);
              localStorage.setItem("nxSplit", e.target.value);
            }}
          />
        )}
      </nav>
      {source && (
        <aside>
          <button style={{ float: "right" }} onClick={() => cite(null)}>
            Close
          </button>
          <strong>
            {source.page ? "Page " + source.page : "Source"} ·{" "}
            {source.method || "Excerpt"}{" "}
          </strong>
          {source.excerpt}
        </aside>
      )}
      <div
        className={
          "split " + (mobile ? "reading " : "") + (collapsed ? "fold" : "")
        }
        style={{ "--split": width + "%" }}
      >
        <div className="left" tabIndex={-1} ref={ref}>
          <Suspense fallback="Loading viewer…">
            <Reader source={source} id={id} page={page} turn={turn} />
          </Suspense>
        </div>

        <div className="right">
          {pending ? (
            <p>
              Document {processing.state}.{" "}
              <Link to={"/file/" + id}>Processing controls</Link>
            </p>
          ) : (
            <>
              <div hidden={tab !== "Chat"} className="discussion">
                <div className="tools">
                  <select
                    aria-label="Conversation"
                    disabled={current}
                    value={thread}
                    onChange={(e) => switchTo("session", e.target.value)}
                  >
                    <option value="">Original conversation</option>
                    {thread &&
                      !sessions.data?.items.some((t) => t._id === thread) && (
                        <option value={thread}>Selected conversation</option>
                      )}
                    {sessions.data?.items.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name} · {new Date(t.updatedAt).toLocaleDateString()}
                      </option>
                    ))}
                  </select>
                  {p > 1 && (
                    <button onClick={() => paginate(p - 1)}>Previous</button>
                  )}
                  {sessions.data?.total > 30 * p && (
                    <button onClick={() => paginate(p + 1)}>More</button>
                  )}
                  <button disabled={current} onClick={() => manage("new")}>
                    <FiPlus /> New
                  </button>
                  {thread && (
                    <>
                      <button
                        disabled={current}
                        onClick={() => manage("rename")}
                      >
                        Rename
                      </button>
                      <button
                        disabled={current}
                        onClick={() => manage("delete")}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
                <Chat
                  key={thread}
                  {...{ id, thread, open, start, current }}
                  value={drafts[thread] || ""}
                  change={(v) => draft((a) => ({ ...a, [thread]: v }))}
                />
              </div>
              {Object.entries(tools).map(
                ([k, Tool]) =>
                  (tab === k || visited.includes(k)) && (
                    <div hidden={tab !== k} key={k}>
                      <Suspense fallback="Loading…">
                        <Tool />
                      </Suspense>
                    </div>
                  ),
              )}
            </>
          )}
        </div>
      </div>
      <Suspense fallback={null}>
        <Toast />
      </Suspense>
    </main>
  );
}
function Chat({ id, thread, open, start, current, value, change }) {
  const path = "/chat/" + id + (thread ? "/" + thread : "");
  const [offset, older] = useState(0),
    [partial, display] = useState(""),
    [error, warn] = useState(""),
    [last, remember] = useState(),
    [stream, live] = useState(true),
    [override, lang] = useState("");
  const preference = useRead("/learning/preferences");
  const language = override || preference.data?.language || "English";
  const controller = useRef(),
    log = useRef();
  const history = useQuery({
    queryKey: [path, offset],
    queryFn: async ({ signal }) => {
      const read = (page) =>
        API.get(path, { signal, params: { page, limit: 20 } });
      const first = await read(1),
        pages = Math.max(
          1,
          Math.ceil(Number(first.headers["x-total-count"] || 0) / 20),
        ),
        page = Math.max(1, pages - offset);
      return { items: (page === 1 ? first : await read(page)).data, page };
    },
  });
  useEffect(
    () => () => {
      controller.current?.abort();
      controller.current = null;
      start(false);
    },
    [start],
  );
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [partial, history.data]);
  async function send(question, retry) {
    if (!question.trim() || controller.current) return;
    if (
      value.trim() &&
      value !== question &&
      !confirm("Replace your unsent draft?")
    )
      return;
    const c = new AbortController();
    controller.current = c;
    const body = retry
      ? { ...retry, stream }
      : {
          question,
          requestId: crypto.randomUUID(),
          thread: thread || undefined,
          stream,
          language,
        };
    remember(body);
    warn("");
    display("");
    start(true);
    change("");
    try {
      let done;
      if (!stream)
        done = (await API.post("/chat/" + id, body, { signal: c.signal })).data;
      else {
        const r = await fetch(API_BASE_URL + "/chat/" + id, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + localStorage.getItem("token"),
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.any([c.signal, AbortSignal.timeout(90000)]),
        });
        if (!r.ok) throw Error();
        if (r.headers.get("content-type")?.includes("application/json"))
          done = await r.json();
        else {
          const reader = r.body
            .pipeThrough(new TextDecoderStream())
            .getReader();
          let buffer = "";
          while (true) {
            const next = await reader.read();
            if (next.done) break;
            buffer += next.value;
            const lines = buffer.split("\n");
            buffer = lines.pop();
            for (const line of lines) {
              if (!line.trim()) continue;
              const event = JSON.parse(line);
              if (event.type === "delta") display((v) => v + event.data);
              if (event.type === "complete") done = event.data;
              if (["error", "cancelled"].includes(event.type)) throw Error();
            }
          }
        }
      }
      if (!done?.answer) throw Error();
      if (controller.current !== c) return;
      older(0);
      display("");
      warn(done.warning || "");
      await cache.invalidateQueries({
        predicate: (q) =>
          q.queryKey[0] === path ||
          String(q.queryKey[0]).startsWith("/workspace/threads/"),
      });
    } catch {
      if (controller.current === c) {
        warn(
          c.signal.aborted
            ? "Stopped. Draft response incomplete."
            : "Interrupted. Retry or turn off streaming.",
        );
        change(question);
      }
    } finally {
      if (controller.current === c) {
        controller.current = null;
        start(false);
      }
    }
  }
  const items = history.data?.items || [];
  return (
    <>
      <div className="messages" ref={log}>
        {history.isPending ? (
          "Loading conversation…"
        ) : history.error ? (
          "Unable to load conversation."
        ) : !items.length && !current ? (
          <div className="intro">
            <BrandLogo variant="symbol" />
            <h2>Ask about this document</h2>
            <p>Explore an idea or find the evidence behind it.</p>
            {["What are the main ideas?", "Explain the key terms"].map((t) => (
              <button key={t} onClick={() => change(t)}>
                {t}
              </button>
            ))}
          </div>
        ) : null}
        {history.data?.page > 1 && (
          <button onClick={() => older(offset + 1)}>Earlier messages</button>
        )}
        {offset > 0 && (
          <button onClick={() => older(offset - 1)}>Newer messages</button>
        )}
        {items.map((m, i) => (
          <article key={m._id || i}>
            <strong>{m.sender === "ai" ? "Nexcript" : "You"}</strong>
            <p>{m.text}</p>
            {m.citations?.map((s, j) => (
              <button key={j} onClick={() => open(s)}>
                [{j + 1}] {s.page ? "Page " + s.page : "Excerpt"}
              </button>
            ))}
            {m.sender === "ai" && (
              <>
                <button
                  aria-label="Copy answer"
                  onClick={() =>
                    navigator.clipboard
                      ?.writeText(m.text)
                      .catch(() => warn("Copy unavailable"))
                  }
                >
                  <FiCopy />
                </button>
                {items[i - 1]?.sender === "user" && (
                  <button
                    disabled={current}
                    onClick={() => send(items[i - 1].text)}
                  >
                    <FiRotateCcw /> Regenerate
                  </button>
                )}
              </>
            )}
          </article>
        ))}
        {current && <strong>{last?.question}</strong>}
        {partial && <p>Draft · {partial}</p>}
      </div>
      <div role="status">
        {current ? "Generating…" : error}
        {error && last && value === last.question && (
          <button onClick={() => send(last.question, last)}>Retry</button>
        )}
      </div>
      <form
        className="compose"
        onSubmit={(e) => {
          e.preventDefault();
          send(value);
        }}
      >
        <textarea
          aria-label="Ask Nexcript"
          placeholder="Ask Nexcript…"
          maxLength={2000}
          disabled={current}
          value={value}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              send(value);
            }
          }}
        />
        <footer>
          <select
            aria-label="Answer language"
            value={language}
            onChange={(e) => lang(e.target.value)}
          >
            {["English", "Tamil", "Tanglish"].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              checked={stream}
              onChange={(e) => live(e.target.checked)}
            />{" "}
            Stream
          </label>
          <span className="grow" />
          {current ? (
            <button
              key="stop"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                controller.current?.abort();
              }}
            >
              Stop
            </button>
          ) : (
            <button
              key="send"
              type="submit"
              className="primary"
              disabled={!value.trim()}
            >
              <FiArrowUp /> Send
            </button>
          )}
        </footer>
      </form>
    </>
  );
}
