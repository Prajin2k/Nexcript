import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useSearchParams, useNavigate, useParams } from "react-router-dom";
import API, { fetchAuthenticatedFileBlobUrl } from "../services/api";
import { BrandLoader } from "../components/BrandLogo";

function PreviewPage() {
  const navigate = useNavigate();
  const [params]=useSearchParams();
  const page=Number(params.get("page"));
  const { id } = useParams();

  const [file, setFile] = useState(null);
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [previewError, setPreviewError] = useState("");

  useEffect(() => {
    let active = true;
    let currentUrl = null;

    const controller = new AbortController();

    const fetchFile = async () => {
      try {
        const {data:selectedFile}=await API.get(`/documents/${id}`,{signal:controller.signal});
        if (!active) return;

        if (!selectedFile) {
          setFile(null);
          setLoading(false);
          return;
        }

        setFile(selectedFile);

        try {
          const { url } = await fetchAuthenticatedFileBlobUrl(selectedFile._id);
          if (!active) {
            URL.revokeObjectURL(url);
            return;
          }
          currentUrl = url;
          setBlobUrl(url);
        } catch {
          if (active) {
            setPreviewError("Stored file could not be loaded for preview.");
          }
        }

        setLoading(false);
      } catch {
        if (active) {
          toast.error("Failed to load file preview");
          setLoading(false);
        }
      }
    };

    fetchFile();

    return () => {
      active = false;
      controller.abort();
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [id]);

  const handleDownload = async () => {
    if (!file) return;
    try {
      const { url } = await fetchAuthenticatedFileBlobUrl(file._id, {
        download: true,
      });
      const link = document.createElement("a");
      link.href = url;
      link.download = file.title || "document";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Failed to download file");
    }
  };

  if (loading) {
    return <BrandLoader label="Loading preview..." minHeight="50vh" />;
  }

  if (!file) {
    return <h3 style={{ color: "var(--nx-text)" }}>File Not Found</h3>;
  }

  return (
    <div className="container-fluid px-lg-4 px-2">
      <button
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

      <div className="mb-4">
        <h2 className="fw-bold" style={{ color: "var(--nx-text)" }}>File Preview</h2>
        <p style={{ color: "var(--nx-muted)" }}>{file.title}</p>
      </div>

      {previewError ? (
        <div className="text-center text-warning py-4">
          <p>{previewError}</p>
        </div>
      ) : file.fileType === "pdf" ? (
        <div className="text-center d-flex justify-content-center gap-3 flex-wrap">
          {blobUrl && (
            <a
              href={Number.isInteger(page)&&page>0?`${blobUrl}#page=${page}`:blobUrl}
              target="_blank"
              rel="noreferrer"
              className="btn"
              style={{
                background: "linear-gradient(90deg,#38bdf8,#2563eb)",
                color: "white",
                border: "none",
                borderRadius: "12px",
                padding: "12px 20px",
                fontWeight: "600",
                textDecoration: "none",
              }}
            >
              Open PDF Preview{Number.isInteger(page)&&page>0?` · Page ${page}`:""}
            </a>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="btn"
            style={{
              background: "#1e293b",
              color: "white",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "12px",
              padding: "12px 20px",
              fontWeight: "600",
            }}
          >
            Download PDF
          </button>
        </div>
      ) : (
        <div className="text-center">
          {blobUrl && (
            <img
              src={blobUrl}
              alt={file.title}
              className="img-fluid rounded shadow"
              style={{
                maxHeight: "80vh",
                objectFit: "contain",
                width: "100%",
                height: "auto",
              }}
            />
          )}
          <div className="mt-3">
            <button
              type="button"
              onClick={handleDownload}
              className="btn"
              style={{
                background: "#1e293b",
                color: "white",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: "12px",
                padding: "10px 18px",
                fontWeight: "600",
              }}
            >
              Download Image
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default PreviewPage;
