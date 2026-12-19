import MoreDocuments from "../components/MoreDocuments";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useNavigate, useParams } from "react-router-dom";
import { fetchHistory } from "../services/api";
import { BrandLoader } from "../components/BrandLogo";

const VALID_FEATURES = new Set(["summary", "quiz", "chat", "flashcards"]);

function SelectFilePage() {
  const navigate = useNavigate();
  const { feature } = useParams();

  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const normalizedFeature = (feature || "").toLowerCase();
  const isValidFeature = VALID_FEATURES.has(normalizedFeature);

  const fetchFiles = useCallback(() => {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetchHistory({ force: reloadKey > 0, signal: controller.signal })
      .then((data) => {
        if (active) {
          setFiles(Array.isArray(data) ? data : []);
          setError("");
        }
      })
      .catch((err) => {
        if (active && err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          const msg =
            err.response?.data?.message || "Failed to load uploaded files.";
          setError(msg);
          toast.error(msg);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  const openFeature = (id) => {
    if (!id || !isValidFeature) return;
    navigate(`/${normalizedFeature}/${id}`);
  };

  if (!isValidFeature) {
    return (
      <div className="container py-4" style={{ color: "var(--nx-text)" }}>
        <h3 className="mb-3">Unsupported Feature</h3>
        <p style={{ color: "var(--nx-muted)" }}>
          The requested AI tool does not exist.
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate("/dashboard")}
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="container py-4">
      <button
        type="button"
        className="btn mb-4 back-btn nx-back-btn"
        onClick={() => navigate(-1)}
        style={{
          borderRadius: "10px",
          padding: "10px 18px",
          fontWeight: "600",
        }}
      >
        ← Back
      </button>

      <h2 className="fw-bold mb-4" style={{ color: "var(--nx-text)" }}>
        Select File for {normalizedFeature.toUpperCase()}
      </h2>

      <MoreDocuments items={files} setItems={setFiles}/>
      {loading ? (
        <BrandLoader label="Loading your documents..." minHeight="40vh" />
      ) : error ? (
        <div
          className="p-4 rounded text-center nx-card"
          style={{
            borderRadius: "20px",
          }}
        >
          <p className="text-danger mb-3">{error}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={fetchFiles}
          >
            Retry
          </button>
        </div>
      ) : files.length === 0 ? (
        <div
          className="p-5 rounded text-center nx-card"
          style={{
            borderRadius: "20px",
          }}
        >
          <h4 className="fw-bold mb-2">No Documents Uploaded Yet</h4>
          <p className="mb-4" style={{ color: "var(--nx-muted)" }}>
            Upload a PDF or image first to use AI{" "}
            {normalizedFeature.toUpperCase()}.
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => navigate("/upload")}
            style={{
              background: "linear-gradient(90deg,#38bdf8,#2563eb)",
              color: "white",
              border: "none",
              borderRadius: "12px",
              padding: "12px 24px",
              fontWeight: "600",
            }}
          >
            Upload Document
          </button>
        </div>
      ) : (
        <div className="row">
          {files.map((file) => (
            <div className="col-12 col-md-6 col-lg-4 mb-4" key={file._id}>
              <div
                className="nx-card"
                onClick={() => openFeature(file._id)}
                style={{
                  borderRadius: "20px",
                  padding: "24px",
                  cursor: "pointer",
                  transition: "0.3s ease",
                  height: "100%",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-5px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0px)";
                }}
              >
                <h5 style={{ fontWeight: "600" }}>{file.title}</h5>
                <p style={{ color: "var(--nx-subtle)", marginTop: "12px" }}>
                  Uploaded: {new Date(file.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default SelectFilePage;
