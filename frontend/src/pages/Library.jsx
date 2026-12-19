import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { FiFolder, FiFileText } from "react-icons/fi";
import { useRead, update } from "../services/queries";
import "../styles/desk.css";
export default function Library() {
  const [filters, set] = useState({ page: 1 }),
    [text, search] = useState(""),
    [grid, toggle] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    const timer = setTimeout(
      () => set((old) => ({ ...old, q: text.trim(), page: 1 })),
      300,
    );
    return () => clearTimeout(timer);
  }, [text]);
  const folders = useRead("/workspace/folders"),
    list = useRead(
      "/workspace/library?" +
        new URLSearchParams(Object.entries(filters).filter(([, v]) => v)),
    );
  const change = (k, v) => set({ ...filters, page: 1, [k]: v });
  const active = folders.data?.find((f) => f._id === filters.folder);
  async function act(method, url, data) {
    warn("");
    try {
      await update(method, "/workspace/" + url, data);
      if (method === "delete") change("folder", "");
    } catch {
      warn("Could not save changes. Check the name or retry.");
    }
  }
  function rename(folder) {
    const name = prompt("Folder name", folder?.name || "")?.trim();
    if (name) act("post", "folders", { id: folder?._id, name });
  }
  const options = folders.data?.map((f) => (
    <option key={f._id} value={f._id}>
      {f.name} ({f.count})
    </option>
  ));
  return (
    <section className="desk">
      <header>
        <h1>Document library</h1>
        <button onClick={() => rename()}>
          <FiFolder /> New folder
        </button>
        <Link to="/upload">Upload</Link>
      </header>
      <div className="tools">
        <input
          type="search"
          maxLength={100}
          placeholder="Search documents"
          aria-label="Search documents"
          value={text}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Folder"
          value={filters.folder || ""}
          onChange={(e) => change("folder", e.target.value)}
        >
          <option value="">All folders</option>
          <option value="none">Unfiled</option>
          {options}
        </select>
        {active && (
          <>
            <button onClick={() => rename(active)}>Rename</button>
            <button
              onClick={() =>
                confirm("Remove folder and keep all documents?") &&
                act("delete", "folders/" + active._id)
              }
            >
              Remove folder
            </button>
          </>
        )}
        {Object.entries({
          type: ["File type", "pdf", "image"],
          state: [
            "Processing",
            "queued",
            "running",
            "complete",
            "partial",
            "failed",
            "empty",
            "cancelled",
          ],
          index: ["Index", "ready", "queued", "running", "failed"],
          sort: ["Sort by", "createdAt", "updatedAt", "title"],
        }).map(([k, values]) => (
          <select
            key={k}
            aria-label={values[0]}
            onChange={(e) => change(k, e.target.value)}
          >
            {values.map((v, i) => (
              <option key={v} value={i ? v : ""}>
                {{
                  createdAt: "Newest",
                  updatedAt: "Last updated",
                  title: "Name",
                }[v] || v}
              </option>
            ))}
          </select>
        ))}
        <button onClick={() => toggle(!grid)}>
          {grid ? "List" : "Grid"} view
        </button>
      </div>
      <p role="status">
        {error ||
          (folders.error || list.error
            ? "Library unavailable. Refresh to retry."
            : list.isPending
              ? "Loading library…"
              : list.data.total
                ? list.data.total +
                  (list.data.total === 1 ? " document" : " documents")
                : "No matching documents.")}
      </p>
      <div className={grid ? "shelf" : ""}>
        {list.data?.items.map((d) => (
          <article key={d._id} className="tools">
            <FiFileText />
            <Link className="grow" to={"/workspace/" + d._id}>
              {d.title}
            </Link>
            <small>
              {d.processing?.state || "Legacy"} ·{" "}
              {d.indexing?.state || "No index"}
            </small>
            <select
              aria-label={"Move " + d.title}
              value={d.folder || ""}
              onChange={(e) =>
                act("patch", "move/" + d._id, {
                  folder: e.target.value || null,
                })
              }
            >
              <option value="">Unfiled</option>
              {options}
            </select>
            <details>
              <summary>Actions</summary>
              <Link to={"/file/" + d._id}>Details</Link> ·{" "}
              <Link to={"/learn/" + d._id}>Study</Link>
              <button
                onClick={async () => {
                  if (
                    confirm(
                      "Delete " +
                        d.title +
                        " and its conversations, notes and learning records permanently?",
                    )
                  )
                    try {
                      await update("delete", "/documents/" + d._id);
                      change("page", 1);
                    } catch {
                      warn("Could not delete the file.");
                    }
                }}
              >
                Delete
              </button>
            </details>
          </article>
        ))}
      </div>
      <footer>
        <button
          disabled={filters.page <= 1}
          onClick={() => change("page", filters.page - 1)}
        >
          Previous
        </button>{" "}
        Page {filters.page}{" "}
        <button
          disabled={!list.data || filters.page * 12 >= list.data.total}
          onClick={() => change("page", filters.page + 1)}
        >
          Next
        </button>
      </footer>
    </section>
  );
}
