import { useEffect, useState }
from "react";

import API from "../services/api";
import { BrandLoader } from "../components/BrandLogo";
import { toast } from "react-toastify";

import { useParams }
from "react-router-dom";

import { useNavigate }
from "react-router-dom";

function FlashcardPage() {

  const navigate =
    useNavigate();

  const { id } =
    useParams();

  const [flashcards,
  setFlashcards] =
    useState([]);

  const [currentCard,
  setCurrentCard] =
    useState(0);

  const [flipped,
  setFlipped] =
    useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const fetchFlashcards = () => {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    let active = true;

    API.get(`/flashcards/${id}`)
      .then((response) => {
        if (!active) return;
        const cards = Array.isArray(response.data?.flashcards)
          ? response.data.flashcards.filter(
              (c) =>
                c &&
                typeof c.question === "string" &&
                typeof c.answer === "string"
            )
          : [];
        setFlashcards(cards);
        setCurrentCard(0);
        setFlipped(false);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        const msg = err.response?.data?.message || "Failed to load flashcards";
        setError(msg);
        toast.error(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const nextCard = () => {

    setFlipped(false);

    if (
      currentCard + 1 <
      flashcards.length
    ) {

      setCurrentCard(
        currentCard + 1
      );
    }
  };

  const prevCard = () => {

    setFlipped(false);

    if (currentCard > 0) {

      setCurrentCard(
        currentCard - 1
      );
    }
  };

  if (loading) {
    return (
      <BrandLoader label="Generating Flashcards..." minHeight="50vh" />
    );
  }

  return (
   <div
  className="container-fluid py-5"
  style={{
    minHeight: "100vh",
    background: "var(--nx-bg)",
    color: "var(--nx-text)",
    paddingInline: "20px",
  }}
>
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

      <h2 className="fw-bold text-center mb-3" style={{ color: "var(--nx-text)" }}>
        AI Flashcards
      </h2>

      {flashcards.length > 0 && (
        <p className="text-center mb-4" style={{ color: "var(--nx-subtle)" }}>
          Card {currentCard + 1} / {flashcards.length} (click card to flip)
        </p>
      )}

      {error ? (
        <div className="text-center py-5" style={{ color: "var(--nx-text)" }}>
          <p className="text-danger mb-3">{error}</p>
          <button
            type="button"
            className="btn btn-primary me-2"
            onClick={fetchFlashcards}
          >
            Retry
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate("/files")}
          >
            Back to Files
          </button>
        </div>
      ) : flashcards.length === 0 ? (
        <div className="text-center py-5" style={{ color: "var(--nx-text)" }}>
          <p style={{ color: "var(--nx-muted)" }}>
            No flashcards could be generated for this document.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate("/files")}
          >
            Back to Files
          </button>
        </div>
      ) : (

        <div
          className="mx-auto"
          style={{
            maxWidth: "700px",
          }}
        >

          <div
  style={{
    perspective: "1200px",
  }}
>

  <div

    onClick={() =>
      setFlipped(!flipped)
    }

    style={{

      position: "relative",

      width: "100%",

      minHeight: "420px",

      transformStyle:
        "preserve-3d",

      transition:
        "transform 0.8s",

      transform: flipped

        ? "rotateY(180deg)"

        : "rotateY(0deg)",

      cursor: "pointer",
    }}
  >

    {/* FRONT SIDE */}

    <div
      style={{

        position: "absolute",

        width: "100%",

        minHeight: "420px",

        backfaceVisibility:
          "hidden",

        borderRadius: "30px",

        background:
          "linear-gradient(135deg,#0f172a,#1e293b)",

        border:
          "1px solid rgba(255,255,255,0.08)",

        boxShadow:
          "0 25px 60px rgba(0,0,0,0.45)",

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        padding: "50px",

        textAlign: "center",

        color: "white",
      }}
    >

      <div>

        <p
          style={{
            color: "#38bdf8",
            fontWeight: "700",
            marginBottom: "25px",
            fontSize: "1.1rem",
          }}
        >

          Question

        </p>

        <h2
          style={{
            lineHeight: "1.8",
            fontWeight: "700",
            fontSize:
              "clamp(1.4rem,3vw,2rem)",
          }}
        >

          {
            flashcards[currentCard]
              .question
          }

        </h2>

      </div>

    </div>

    {/* BACK SIDE */}

    <div
      style={{

        position: "absolute",

        width: "100%",

        minHeight: "420px",

        backfaceVisibility:
          "hidden",

        transform:
          "rotateY(180deg)",

        borderRadius: "30px",

        background:
          "linear-gradient(135deg,#1e293b,#0f172a)",

        border:
          "1px solid rgba(255,255,255,0.08)",

        boxShadow:
          "0 25px 60px rgba(0,0,0,0.45)",

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        padding: "50px",

        textAlign: "center",

        color: "white",
      }}
    >

      <div>

        <p
          style={{
            color: "#4ade80",
            fontWeight: "700",
            marginBottom: "25px",
            fontSize: "1.1rem",
          }}
        >

          Answer

        </p>

        <h2
          style={{
            lineHeight: "1.8",
            fontWeight: "700",
            fontSize:
              "clamp(1.2rem,3vw,1.8rem)",
          }}
        >

          {
            flashcards[currentCard]
              .answer
          }
          {flashcards[currentCard].source?.page&&<small className="d-block">Page {flashcards[currentCard].source.page}</small>}

        </h2>

      </div>

    </div>

  </div>

</div>

          <div
            className="d-flex justify-content-between mt-4"
          >

            <button
              className="btn"

style={{

  background:
    "linear-gradient(90deg,#38bdf8,#2563eb)",

  border: "none",

  color: "white",

  borderRadius: "14px",

  padding: "12px 24px",

  fontWeight: "600",

  boxShadow:
    "0 10px 25px rgba(37,99,235,0.35)",
}}

              onClick={prevCard}
            >

              Previous

            </button>

            <button
              className="btn"

style={{

  background:
    "linear-gradient(90deg,#38bdf8,#2563eb)",

  border: "none",

  color: "white",

  borderRadius: "14px",

  padding: "12px 24px",

  fontWeight: "600",

  boxShadow:
    "0 10px 25px rgba(37,99,235,0.35)",
}}

              onClick={nextCard}
            >

              Next

            </button>

          </div>

        </div>
      )}

    </div>
  );
}

export default FlashcardPage;