import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useNavigate, useParams } from "react-router-dom";
import API from "../services/api";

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

    API.get("/history")
      .then((response) => {
        if (active) {
          setFiles(Array.isArray(response.data) ? response.data : []);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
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
    };
  }, [reloadKey]);

  const openFeature = (id) => {
    if (!id || !isValidFeature) return;
    navigate(`/${normalizedFeature}/${id}`);
  };

  if (!isValidFeature) {
    return (
      <div className="container py-4 text-white">
        <h3 className="mb-3">Unsupported Feature</h3>
        <p style={{ color: "#cbd5e1" }}>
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
        className="btn mb-4 back-btn"
        onClick={() => navigate(-1)}
        style={{
          background: "#1e293b",
          color: "white",
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "10px",
          padding: "10px 18px",
          fontWeight: "600",
        }}
      >
        ← Back
      </button>

      <h2 className="fw-bold mb-4" style={{ color: "white" }}>
        Select File for {normalizedFeature.toUpperCase()}
      </h2>

      {loading ? (
        <div className="d-flex align-items-center gap-3 py-5 text-white">
          <div className="spinner-border text-info" role="status" />
          <span>Loading your documents...</span>
        </div>
      ) : error ? (
        <div
          className="p-4 rounded text-center"
          style={{
            background: "rgba(30,41,59,0.95)",
            border: "1px solid rgba(239,68,68,0.3)",
            borderRadius: "20px",
            color: "white",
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
          className="p-5 rounded text-center"
          style={{
            background: "rgba(30,41,59,0.95)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "20px",
            color: "white",
          }}
        >
          <h4 className="fw-bold mb-2">No Documents Uploaded Yet</h4>
          <p className="mb-4" style={{ color: "#cbd5e1" }}>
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
                onClick={() => openFeature(file._id)}
                style={{
                  background: "rgba(30,41,59,0.95)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "20px",
                  padding: "24px",
                  color: "white",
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
                <p style={{ color: "#94a3b8", marginTop: "12px" }}>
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
