import MoreDocuments from "../components/MoreDocuments";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import API, { fetchAuthenticatedFileBlobUrl, fetchHistory } from "../services/api";
import { BrandLoader } from "../components/BrandLogo";

function AuthThumbnail({ fileId, title, generated }) {
  const [src, setSrc] = useState(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!shouldLoad) return undefined;
    let active = true;
    let objectUrl = null;
    const controller = new AbortController();

    (generated ? API.get(`/documents/${fileId}/thumbnail`,{signal:controller.signal,responseType:"blob"}).then(r=>({url:URL.createObjectURL(r.data)})) : fetchAuthenticatedFileBlobUrl(fileId, { signal: controller.signal }))
      .then(({ url }) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setSrc(url);
      })
      .catch(() => {
        if (active) setSrc(null);
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId, shouldLoad,generated]);

  if (!src) {
    return (
      <div
        ref={containerRef}
        className="d-flex justify-content-center align-items-center rounded"
        style={{
          height: "180px",
          background: "rgba(255,255,255,0.06)",
          border: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <span style={{ color: "#94a3b8" }}>
          {shouldLoad ? "Preview unavailable" : "Loading preview..."}
        </span>
      </div>
    );
  }

  return (
    <img
      ref={containerRef}
      src={src}
      alt={title}
      loading="lazy"
      decoding="async"
      className="img-fluid rounded"
      style={{
        height: "180px",
        objectFit: "cover",
        width: "100%",
      }}
    />
  );
}
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";

function FilesPage() {
const deleteFile = async (id) => {

  const confirmDelete =
    window.confirm(
      "Delete this file?"
    );

  if (!confirmDelete) return;

  try {
    await API.delete(`/history/${id}`);

    setFiles(await fetchHistory({force:true}));
    toast.success("File Deleted");

  } catch {

    toast.error("Delete Failed");
  }
};
  const [files, setFiles] =
    useState([]);
    const [search, setSearch] =
  useState("");
  const [loading, setLoading] =
    useState(true);

  const navigate = useNavigate();

  // FETCH FILES

    const deferredSearch = useDeferredValue(search);

    useEffect(() => {
        const controller = new AbortController();

        const fetchFiles = async () => {
            try {
                const data = await fetchHistory({ signal: controller.signal });
                setFiles(Array.isArray(data) ? data : []);
                setLoading(false);
            } catch (err) {
                if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
                    toast.error("Failed to load files");
                    setLoading(false);
                }
            }
        };
        fetchFiles();
        return () => controller.abort();
    }, []);
const filteredFiles = useMemo(() => {
  const q = deferredSearch.toLowerCase();
  return files.filter((file) => file.title.toLowerCase().includes(q));
}, [files, deferredSearch]);
  return (

    <div className="container-fluid px-lg-4 px-2">
      <button className="btn btn-primary float-end" onClick={()=>navigate("/library")}>Organize library</button>
<button
  className="btn mb-4 back-btn nx-back-btn"

  onClick={() =>
    navigate(-1)
  }

  style={{
    borderRadius: "10px",

    padding: "10px 18px",

    fontWeight: "600",
  }}
>

  ← Back

</button>
      <div className="mb-4">

        <h2
  className="fw-bold"
  style={{

    fontSize:
      "clamp(2rem,5vw,3rem)",

    background:
      "linear-gradient(90deg,#38bdf8,#2563eb)",

    WebkitBackgroundClip:
      "text",

    WebkitTextFillColor:
      "transparent",
  }}
>

          Uploaded Files

        </h2>

        <p style={{
  color: "var(--nx-muted)",
}}>

          View and interact with
          uploaded documents.

        </p>
    {/* SEARCH BAR */}

<div className="mb-4">

  <input
    type="text"

    className="form-control nx-input"

    placeholder="Search files..."

    value={search}

    onChange={(e) =>
      setSearch(e.target.value)
    }
            style={{
              borderRadius: "12px",
  padding: "14px",
}}
  />

              </div>
              <p style={{
 color: "var(--nx-muted)",
}}>

  {search ? "Matches in loaded files:" : "Total Files:"}
  {" "}
  {search ? filteredFiles.length : files.total ?? files.length}

</p>
      </div>

      <MoreDocuments items={files} setItems={setFiles}/>
      {loading ? (

        <div className="row" aria-busy="true" aria-label="Loading your files">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div className="col-lg-4 col-md-6 mb-5" key={idx}>
              <div
                className="border-0 shadow h-100 nx-card p-3 d-flex flex-column justify-content-between"
                style={{ borderRadius: "20px", minHeight: "460px" }}
              >
                <div
                  className="rounded"
                  style={{
                    height: "180px",
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                />
                {idx === 0 && (
                  <BrandLoader label="Loading your files..." size="sm" />
                )}
                <div
                  className="rounded"
                  style={{ height: "42px", background: "rgba(255,255,255,0.04)" }}
                />
              </div>
            </div>
          ))}
        </div>

      ) : (

        <div className="row">

          {filteredFiles.map((file) => (

            <div
             className="col-lg-4 col-md-6 mb-5"
              key={file._id}
            >

              <div
  className="border-0 shadow h-100 nx-card"

  onClick={() =>
    navigate(`/file/${file._id}`)
  }
  style={{

  borderRadius: "20px",
    minHeight: "460px",
    overflow: "hidden",

position: "relative",

transition:
  "all 0.35s ease",
  backdropFilter:
    "blur(12px)",

    cursor: "pointer",
  boxShadow:
  "0 10px 30px rgba(0,0,0,0.15)",
}}

  onMouseEnter={(e) => {

  e.currentTarget.style.transform =
    "translateY(-10px)";

  e.currentTarget.style.boxShadow =
    "0 20px 40px rgba(37,99,235,0.25)";

  e.currentTarget.style.border =
    "1px solid rgba(56,189,248,0.4)";
}}

onMouseLeave={(e) => {

  e.currentTarget.style.transform =
    "translateY(0px)";

  e.currentTarget.style.boxShadow =
    "0 10px 30px rgba(0,0,0,0.25)";

  e.currentTarget.style.border =
    "1px solid rgba(255,255,255,0.08)";
}}
>
                

               <div
                  className="card-body"
                  style={{
                    padding: "24px",
                  }}
>
                    {/* FILE PREVIEW */}

<div className="text-center mb-3">

  {file.fileType === "image" || file.processing?.hasThumbnail ? (

    <AuthThumbnail generated={file.processing?.hasThumbnail} fileId={file._id} title={file.title} />

  ) : (

    <div
      className="d-flex justify-content-center align-items-center rounded"
      style={{

  height: "180px",

  background:
    "rgba(255,255,255,0.06)",

  border:
    "1px solid rgba(255,255,255,0.08)",
}}
    >

      <h1
        style={{
          fontSize: "70px",
        }}
      >

        📄

      </h1>

    </div>
  )}

</div>
                <h5
  className="fw-bold"
  style={{
    fontSize: "1.35rem",

fontWeight: "700",

minHeight: "60px",
    marginBottom: "12px",
    lineHeight: "1.3",
  }}
>

                    {file.title.length > 22

  ? file.title.slice(0, 22) + "..."

  : file.title}

                  </h5>

                  <div className="mb-3">

  <span
    style={{

      background:
        file.fileType === "pdf"

          ? "rgba(239,68,68,0.2)"

          : "rgba(34,197,94,0.2)",

      color:
        file.fileType === "pdf"

          ? "#f87171"

          : "#4ade80",

      padding: "6px 14px",

      borderRadius: "30px",

      fontSize: "0.85rem",

      fontWeight: "600",
    }}
  >

    {file.fileType.toUpperCase()}

  </span>

</div>

                  <p
                    style={{
                      fontSize: "1rem",

color: "#94a3b8",

marginBottom: "22px",
                    }}
                  >

                    Uploaded:
                    {" "}
                    {new Date(
                      file.createdAt
                    ).toLocaleDateString()}

                  </p>

                  {/* ACTION BUTTONS */}

                  <div className="d-flex flex-wrap"
                 style={{
  gap: "12px",
}} >

                   
                    <button
                        className="btn btn-sm"

                        onClick={(e) => {

  e.stopPropagation();

  deleteFile(file._id);
}}
                      style={{

  background:
    "linear-gradient(90deg,#ef4444,#dc2626)",

  color: "white",

  border: "none",

  borderRadius: "10px",

                        fontWeight: "600",
  padding: "12px 18px",

width: "100%",
}}
                        >

                        Delete

                              </button>
                              <button
                            className="btn btn-sm"

                           onClick={(e) => {

  e.stopPropagation();

  navigate(
    `/preview/${file._id}`
  );
}}
                      style={{

  background:
    "linear-gradient(90deg,#38bdf8,#2563eb)",

  color: "white",

  border: "none",

  borderRadius: "14px",

  fontWeight: "700",

  padding: "12px 18px",

  width: "100%",

  transition: "0.3s",
}}
                            >

                            Preview

                            </button>
                  </div>

                </div>

              </div>

            </div>
          ))}

        </div>
      )}

    </div>
  );
}

export default FilesPage;