import { useEffect, useRef, useState } from "react";
import { fetchAuthenticatedFileBlobUrl } from "../services/api";
import { FiMaximize, FiMinus, FiPlus } from "react-icons/fi";
import * as pdf from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";
pdf.GlobalWorkerOptions.workerSrc = worker;
export default function Reader({ id, page, turn, source }) {
  const [doc, set] = useState(),
    [zoom, scale] = useState(1),
    [width, size] = useState(640),
    [msg, note] = useState("Opening document…"),
    [image, img] = useState(""),
    [search, find] = useState("");
  const panel = useRef(),
    box = useRef(),
    stage = useRef(),
    searchId = useRef(0);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => {
      if (e.contentRect.width) size(e.contentRect.width);
    });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const c = new AbortController();
    let url, task;
    fetchAuthenticatedFileBlobUrl(id, { signal: c.signal })
      .then(async (r) => {
        url = r.url;
        if (c.signal.aborted) return URL.revokeObjectURL(url);
        if (r.type.startsWith("image/")) {
          img(url);
          note("");
          return;
        }
        task = pdf.getDocument({ url, isEvalSupported: false });
        const file = await task.promise;
        if (!c.signal.aborted) set(file);
      })
      .catch(() => {
        if (!c.signal.aborted) note("Preview unavailable. Check file access.");
      });
    return () => {
      c.abort();
      task?.destroy();
      if (url) URL.revokeObjectURL(url);
      searchId.current = -1;
    };
  }, [id]);
  useEffect(() => {
    if (!doc) return;
    let disposed = false,
      job,
      layer;
    const root = stage.current;
    root.replaceChildren();
    doc
      .getPage(page)
      .then(async (p) => {
        if (disposed) return;
        const viewport = p.getViewport({
          scale: Math.min(
            3,
            ((width - 24) * zoom) / p.getViewport({ scale: 1 }).width,
            Math.sqrt(
              4000000 /
                (p.getViewport({ scale: 1 }).width *
                  p.getViewport({ scale: 1 }).height),
            ),
          ),
        });
        const canvas = document.createElement("canvas"),
          text = document.createElement("div");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        text.className = "textLayer";
        root.style.setProperty("--scale-factor", viewport.scale);
        root.style.setProperty("--total-scale-factor", viewport.scale);
        root.append(canvas, text);
        job = p.render({ canvasContext: canvas.getContext("2d"), viewport });
        await job.promise;
        if (disposed) return;
        note("");
        box.current.scrollTop = 0;
        layer = new pdf.TextLayer({
          textContentSource: p.streamTextContent(),
          container: text,
          viewport,
        });
        await layer.render();
        if (
          !disposed &&
          source?.page === page &&
          source.method !== "ocr" &&
          CSS.highlights &&
          window.Highlight
        ) {
          const query = source.excerpt?.replace(/\s/g, "");
          const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
          let node,
            joined = "";
          const points = [];
          while ((node = walker.nextNode())) {
            for (let i = 0; i < node.length; i++)
              if (!/\s/.test(node.data[i])) {
                joined += node.data[i];
                points.push([node, i]);
              }
          }
          const at = joined.indexOf(query);
          if (query && at >= 0 && joined.lastIndexOf(query) === at) {
            const range = new Range(),
              [end, offset] = points[at + query.length - 1];
            range.setStart(...points[at]);
            range.setEnd(end, offset + 1);
            CSS.highlights.set("nx-source", new Highlight(range));
            end.parentElement.scrollIntoView({ block: "center" });
          }
        }
      })
      .catch(() => {
        if (!disposed) note("Page unavailable. Try a different page.");
      });
    return () => {
      disposed = true;
      job?.cancel();
      layer?.cancel();
      CSS.highlights?.delete("nx-source");
    };
  }, [doc, page, width, zoom, source]);
  async function locate(e) {
    e.preventDefault();
    const q = search.trim().toLowerCase(),
      key = ++searchId.current;
    if (!q) return;
    note("Searching…");
    try {
      for (let i = 0; i < doc.numPages; i++) {
        const n = ((page + i) % doc.numPages) + 1;
        const content = await (await doc.getPage(n)).getTextContent();
        if (key !== searchId.current) return;
        if (
          content.items
            .map((t) => t.str)
            .join(" ")
            .toLowerCase()
            .includes(q)
        ) {
          turn(n);
          note("Match on page " + n);
          return;
        }
      }
      note("No match in selectable text.");
    } catch {
      note("Search interrupted.");
    }
  }
  return (
    <section ref={panel} className="reader" aria-label="Document reader">
      <div className="tools">
        {doc && (
          <>
            <button
              disabled={page <= 1}
              onClick={() => turn(page - 1)}
              aria-label="Previous page"
            >
              ‹
            </button>
            <label>
              Page{" "}
              <input
                type="number"
                min={1}
                max={doc.numPages}
                key={page}
                defaultValue={page}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                onBlur={(e) => {
                  const n = +e.target.value;
                  if (Number.isInteger(n) && n > 0 && n <= doc.numPages)
                    turn(n);
                  else e.target.value = page;
                }}
              />{" "}
              / {doc.numPages}
            </label>
            <button
              disabled={page >= doc.numPages}
              aria-label="Next page"
              onClick={() => turn(page + 1)}
            >
              ›
            </button>
          </>
        )}
        <button
          aria-label="Zoom out"
          onClick={() => scale(Math.max(0.5, zoom - 0.25))}
        >
          <FiMinus />
        </button>
        <button onClick={() => scale(1)}>Fit</button>
        <button
          aria-label="Zoom in"
          onClick={() => scale(Math.min(3, zoom + 0.25))}
        >
          <FiPlus />
        </button>
        <button
          aria-label="Fullscreen"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : panel.current.requestFullscreen?.()
          }
        >
          <FiMaximize />
        </button>
        {doc && (
          <form onSubmit={locate}>
            <input
              aria-label="Find text"
              placeholder="Find text"
              type="search"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            <button>Find next</button>
          </form>
        )}
      </div>
      <div
        className="paper"
        role="region"
        aria-label="PDF page"
        tabIndex={0}
        ref={box}
      >
        <span role="status">{msg}</span>
        {image && (
          <img
            alt="Uploaded document"
            src={image}
            style={{ width: zoom * 100 + "%" }}
          />
        )}
        <div ref={stage} className="sheet" />
      </div>
    </section>
  );
}
