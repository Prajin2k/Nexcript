import { useEffect, useMemo, useState } from "react";
import { fetchHistory } from "../services/api";
import { toast } from "react-toastify";
import BrandLogo from "../components/BrandLogo";

import { useNavigate } from "react-router-dom";

function Dashboard() {

  const navigate = useNavigate();
  const [files, setFiles] =
    useState([]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchFiles = async () => {
      try {
        const data = await fetchHistory({ signal: controller.signal });
        setFiles(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          toast.error("Failed to load dashboard files");
        }
      }
    };

    fetchFiles();
    return () => controller.abort();
  }, []);

  const recentFiles = useMemo(() => files.slice(0, 5), [files]);

  const features = useMemo(() => [

    {
      title: "AI Flashcards",

      count: files.total ?? files.length,

      color: "primary",

     path: "/select-file/flashcards",
    },

    {
      title: "AI Summary",

      count: files.total ?? files.length,

      color: "success",

      path: "/select-file/summary",
    },

    {
      title: "AI Quiz",

      count: files.total ?? files.length,

      color: "warning",

      path: "/select-file/quiz",
    },

    {
      title: "AI Chat",

      count: files.total ?? files.length,

      color: "dark",

      path: "/select-file/chat",
    },
  ], [files.length, files.total]);

  return (

    <div className="container-fluid px-lg-4 px-2">

      {/* HEADER */}

      <div className="mb-4">
        <BrandLogo
          variant="compact"
          size="lg"
          animated
          wordmarkStyle={{ fontSize: "clamp(1.85rem,4.5vw,2.75rem)" }}
        />

        <p
          className="mt-2 mb-0"
          style={{
            color: "var(--nx-muted)",
          }}
        >
          AI Research and Document Intelligence Assistant — Beyond reading. Into understanding.
        </p>

      </div>

      {/* STATS CARDS */}

      <div className="row">

        {features.map((item, index) => (

          <div
            className="col-12 col-sm-6 col-lg-3 mb-4"
            key={index}
          >

            <div
              className="border-0 shadow-lg"
              style={{

  borderRadius: "20px",

  cursor: "pointer",

  background: "var(--nx-card-bg)",

  backdropFilter:
    "blur(12px)",
boxShadow:
  "0 10px 35px rgba(0,0,0,0.18)",
  border:
   "1px solid var(--nx-border)",

 color: "var(--nx-text)",


  transition: "0.3s",
              }}
              

              onClick={() =>
                navigate(item.path)
              }
              onMouseEnter={(e) => {

  e.currentTarget.style.transform =
    "translateY(-5px)";
}}

onMouseLeave={(e) => {

  e.currentTarget.style.transform =
    "translateY(0px)";
}}
            >

              <div
  className="card-body d-flex flex-column justify-content-center"
  style={{
    minHeight: "170px",
    padding: "28px",
  }}
>

                <h5
  style={{
    fontSize: "clamp(1rem,2vw,1.2rem)",
    fontWeight: "600",
    marginBottom: "16px",
  }}
>

                  {item.title}

                </h5>
              <p
  style={{
    color: "var(--nx-muted)",
    fontSize: "clamp(0.9rem,2vw,1rem)",
    fontWeight: "500",
    lineHeight: "1.6",
  }}
>

  {item.title === "AI Flashcards" &&
    "Revise concepts with AI flashcards"}

  {item.title === "AI Summary" &&
    "Generate smart AI-powered summaries"}

  {item.title === "AI Quiz" &&
    "Practice with interactive quizzes"}

  {item.title === "AI Chat" &&
    "Chat intelligently with documents"}

</p>

              </div>

            </div>

          </div>
        ))}

      </div>

      {/* RECENT FILES */}

      <div
        className="border-0 shadow"
        style={{

 background: "var(--nx-card-bg)",


  backdropFilter:
    "blur(12px)",
boxShadow:
  "0 10px 35px rgba(0,0,0,0.18)",
  borderRadius: "20px",
overflow: "hidden",
  color: "var(--nx-text)",    

  border:
   "1px solid var(--nx-border)",
}}
      >

        <div
  className="card-body"
  style={{
    padding: "clamp(18px,4vw,36px)",
  }}
>

        <h4
  className="fw-bold mb-4"
  style={{

    fontSize: "clamp(1.4rem,4vw,2rem)",

    background:
      "linear-gradient(90deg,#38bdf8,#2563eb)",

    WebkitBackgroundClip:
      "text",

    WebkitTextFillColor:
      "transparent",
  }}
>

  Recent Uploads

</h4>

          {recentFiles.length === 0 ? (

            <div className="text-center py-4">
              <BrandLogo variant="symbol" size="md" animated={false} badge />
              <p className="mt-3 mb-0" style={{ color: "var(--nx-muted)" }}>No files uploaded.</p>
            </div>

          ) : (

            recentFiles.map((file) => (

              <div
  key={file._id}
  className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3"
  style={{
    padding: "24px 10px",

    borderBottom:
     "1px solid rgba(255,255,255,0.12)",
  }}
>

                <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "6px",
      }}
    >

                 <h6
  style={{
    fontSize: "clamp(1rem,3vw,1.4rem)",
    fontWeight: "600",
    marginBottom: "6px",
  }}
>

                    {file.title}

                  </h6>

                  <small style={{
  color: "var(--nx-subtle)",
  fontSize: "1rem",
}}>

                    {new Date(
                      file.createdAt
                    ).toLocaleDateString()}

                  </small>

                </div>

                <button
                  className="btn btn-sm"
                  style={{

  background:
    "var(--nx-card-alt)",

  color: "#0284c7",

  border:
    "1px solid rgba(56,189,248,0.35)",

  borderRadius: "12px",

  fontWeight: "600",

  padding: "8px 18px",

  transition: "0.3s",
                  }}
                  onMouseEnter={(e) => {

  e.currentTarget.style.background =
    "#2563eb";

  e.currentTarget.style.color =
    "white";
}}

onMouseLeave={(e) => {

  e.currentTarget.style.background =
    "var(--nx-card-alt)";

  e.currentTarget.style.color =
    "#0284c7";
}}

                  onClick={() =>
                   navigate(
  `/file/${file._id}`
)
                  }
                >

                  Open

                </button>

              </div>
            ))
          )}

        </div>

      </div>

    </div>
  );
}

export default Dashboard;