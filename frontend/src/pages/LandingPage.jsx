import { useLayoutEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowRight,
  FaBars,
  FaCheckCircle,
  FaComments,
  FaFilePdf,
  FaImage,
  FaLayerGroup,
  FaQuestionCircle,
  FaShieldAlt,
  FaTimes,
} from "react-icons/fa";
import BrandLogo from "../components/BrandLogo";
import AttributionFooter from "../components/AttributionFooter";
import "../styles/landing.css";

const PREVIEW_MODES = [
  { id: "summary", label: "AI Summary" },
  { id: "flashcards", label: "AI Flashcards" },
  { id: "quiz", label: "AI Quiz" },
  { id: "chat", label: "AI Chat" },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("summary");
  const [summaryLang, setSummaryLang] = useState("English");
  const [cardFlipped, setCardFlipped] = useState(false);
  const [selectedQuizOption, setSelectedQuizOption] = useState(null);

  const isAuthenticated =
    Boolean(localStorage.getItem("token")) &&
    Boolean(localStorage.getItem("userInfo"));

  const getStartedPath = isAuthenticated ? "/dashboard" : "/register";

  useLayoutEffect(() => {
    const robotsMeta = document.querySelector('meta[name="robots"]');
    if (robotsMeta) {
      robotsMeta.setAttribute("content", "index, follow");
    }
  }, []);

  return (
    <div className="nx-landing">
      {/* NAVIGATION */}
      <header className="nx-landing-nav">
        <div className="container py-3 d-flex align-items-center justify-content-between gap-3">
          <Link to="/" className="text-decoration-none d-inline-flex align-items-center">
            <BrandLogo variant="compact" size="sm" darkSurface animated />
          </Link>

          <nav className="d-none d-md-flex align-items-center gap-4" aria-label="Primary navigation">
            <a href="#features" className="nx-landing-nav__link">
              Features
            </a>
            <a href="#how-it-works" className="nx-landing-nav__link">
              How It Works
            </a>
            <a href="#formats" className="nx-landing-nav__link">
              Formats
            </a>
            <Link to="/login" className="nx-landing-nav__link">
              Sign In
            </Link>
            <Link to={getStartedPath} className="nx-btn-primary">
              Get Started
            </Link>
          </nav>

          <button
            type="button"
            className="btn d-md-none"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            style={{
              border: "1px solid rgba(56, 189, 248, 0.25)",
              color: "#e2e8f0",
              borderRadius: "10px",
              width: "42px",
              height: "42px",
            }}
          >
            {mobileMenuOpen ? <FaTimes /> : <FaBars />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="container pb-3 d-md-none">
            <div
              className="d-flex flex-column gap-3 p-3 rounded-4"
              style={{
                background: "rgba(15, 23, 42, 0.96)",
                border: "1px solid rgba(56, 189, 248, 0.2)",
              }}
            >
              <a
                href="#features"
                className="nx-landing-nav__link"
                onClick={() => setMobileMenuOpen(false)}
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="nx-landing-nav__link"
                onClick={() => setMobileMenuOpen(false)}
              >
                How It Works
              </a>
              <Link
                to="/login"
                className="nx-landing-nav__link"
                onClick={() => setMobileMenuOpen(false)}
              >
                Sign In
              </Link>
              <Link
                to={getStartedPath}
                className="nx-btn-primary"
                onClick={() => setMobileMenuOpen(false)}
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* HERO SECTION */}
        <section className="container py-5 py-lg-6" style={{ paddingTop: "3.5rem", paddingBottom: "4rem" }}>
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <div className="nx-hero-badge mb-4">
                <span>AI Research &amp; Document Intelligence Assistant</span>
              </div>

              <h1 className="nx-hero-title mb-4">
                Beyond reading. <span>Into understanding.</span>
              </h1>

              <p className="fs-5 mb-4" style={{ color: "#cbd5e1", lineHeight: 1.7 }}>
                Nexcript transforms PDFs and study images into structured knowledge. Extract text with PDF.js and
                Tesseract OCR, generate cached AI summaries with translation and PDF export, revise with flashcards,
                test yourself with difficulty-tuned quizzes, and chat directly with your documents.
              </p>

              <div className="d-flex flex-wrap gap-3 mb-4">
                <Link to={getStartedPath} className="nx-btn-primary">
                  <span>Get Started Free</span>
                  <FaArrowRight />
                </Link>
                <a href="#features" className="nx-btn-secondary">
                  Explore Features
                </a>
              </div>

              <div className="d-flex flex-wrap gap-4 pt-2" style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
                <span className="d-inline-flex align-items-center gap-2">
                  <FaCheckCircle style={{ color: "#22d3ee" }} />
                  PDF.js &amp; Tesseract OCR
                </span>
                <span className="d-inline-flex align-items-center gap-2">
                  <FaCheckCircle style={{ color: "#22d3ee" }} />
                  Private GridFS Storage
                </span>
                <span className="d-inline-flex align-items-center gap-2">
                  <FaCheckCircle style={{ color: "#22d3ee" }} />
                  Document-Grounded AI
                </span>
              </div>
            </div>

            {/* INTERACTIVE PRODUCT PREVIEW */}
            <div className="col-lg-6">
              <div className="nx-preview-shell">
                <div className="nx-preview-header">
                  <div className="d-flex align-items-center gap-2 min-width-0" style={{ minWidth: 0 }}>
                    <BrandLogo variant="symbol" size="sm" animated scanning iconSize={22} />
                    <span
                      className="fw-semibold text-truncate"
                      style={{ fontSize: "0.9rem", color: "#e2e8f0" }}
                    >
                      Distributed_Systems_Notes.pdf
                    </span>
                  </div>
                  <span
                    className="badge"
                    style={{
                      background: "rgba(34, 211, 238, 0.14)",
                      color: "#22d3ee",
                      border: "1px solid rgba(34, 211, 238, 0.28)",
                    }}
                  >
                    Interactive Preview
                  </span>
                </div>

                <div className="nx-preview-tabs" role="tablist" aria-label="Nexcript feature preview">
                  {PREVIEW_MODES.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      className={`nx-preview-tab ${activeTab === tab.id ? "active" : ""}`}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="p-4" style={{ minHeight: "285px" }}>
                  {activeTab === "summary" && (
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                        <span className="fw-semibold" style={{ color: "#38bdf8" }}>
                          Structured Study Summary
                        </span>
                        <div className="d-flex gap-2">
                          {["English", "French"].map((lang) => (
                            <button
                              key={lang}
                              type="button"
                              className={`nx-preview-tab ${summaryLang === lang ? "active" : ""}`}
                              onClick={() => setSummaryLang(lang)}
                            >
                              {lang}
                            </button>
                          ))}
                        </div>
                      </div>
                      <ul className="mb-3 ps-3" style={{ color: "#cbd5e1", lineHeight: 1.75 }}>
                        {summaryLang === "English" ? (
                          <>
                            <li>
                              <strong>CAP Theorem:</strong> Distributed stores trade off Consistency, Availability, and
                              Partition Tolerance under network splits.
                            </li>
                            <li>
                              <strong>Raft Consensus:</strong> Separates leader election, log replication, and safety
                              for understandable fault tolerance.
                            </li>
                          </>
                        ) : (
                          <>
                            <li>
                              <strong>Théorème CAP :</strong> Les systèmes distribués arbitrent entre cohérence,
                              disponibilité et tolérance au partitionnement.
                            </li>
                            <li>
                              <strong>Consensus Raft :</strong> Sépare l’élection du leader et la réplication des
                              journaux pour la tolérance aux pannes.
                            </li>
                          </>
                        )}
                      </ul>
                      <small style={{ color: "#94a3b8" }}>
                        Supports chunked caching, multi-language translation, and client-side PDF export.
                      </small>
                    </div>
                  )}

                  {activeTab === "flashcards" && (
                    <div className="d-flex flex-column justify-content-between h-100">
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <span className="fw-semibold" style={{ color: "#38bdf8" }}>
                          Active Recall Deck
                        </span>
                        <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>Card 1 / 10</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCardFlipped((f) => !f)}
                        className="text-start w-100 p-4 rounded-4"
                        style={{
                          background: "rgba(11, 17, 32, 0.78)",
                          border: "1px solid rgba(56, 189, 248, 0.28)",
                          color: "#f8fafc",
                          cursor: "pointer",
                        }}
                      >
                        <div className="small text-info mb-2 fw-semibold">
                          {cardFlipped ? "Answer (Click to flip)" : "Question (Click to flip)"}
                        </div>
                        <div className="fs-6" style={{ color: "#e2e8f0", lineHeight: 1.6 }}>
                          {cardFlipped
                            ? "Quorum intersection requires R + W > N so every read overlaps with at least one replica holding the latest write."
                            : "Why does quorum consistency require R + W > N in replicated storage?"}
                        </div>
                      </button>
                    </div>
                  )}

                  {activeTab === "quiz" && (
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <span className="fw-semibold" style={{ color: "#38bdf8" }}>
                          MCQ Practice (Moderate)
                        </span>
                        <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>Question 1 / 5</span>
                      </div>
                      <p className="fw-semibold mb-3" style={{ color: "#f8fafc" }}>
                        Which phase in Raft ensures a single node coordinates log replication?
                      </p>
                      <div className="d-grid gap-2">
                        {[
                          "Leader Election",
                          "Snapshot Compaction",
                          "Gossip Heartbeat",
                        ].map((opt) => {
                          const isSelected = selectedQuizOption === opt;
                          const isCorrect = opt === "Leader Election";
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setSelectedQuizOption(opt)}
                              className="text-start px-3 py-2 rounded-3"
                              style={{
                                background: isSelected
                                  ? isCorrect
                                    ? "rgba(34, 197, 94, 0.18)"
                                    : "rgba(239, 68, 68, 0.18)"
                                  : "rgba(255, 255, 255, 0.04)",
                                border: isSelected
                                  ? isCorrect
                                    ? "1px solid #22c55e"
                                    : "1px solid #ef4444"
                                  : "1px solid rgba(255, 255, 255, 0.1)",
                                color: "#e2e8f0",
                              }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activeTab === "chat" && (
                    <div className="d-flex flex-column gap-3">
                      <div className="d-flex justify-content-between align-items-center">
                        <span className="fw-semibold" style={{ color: "#38bdf8" }}>
                          Document-Grounded Chat
                        </span>
                        <span style={{ color: "#94a3b8", fontSize: "0.82rem" }}>
                          Research &amp; Resume Reviewer Modes
                        </span>
                      </div>
                      <div
                        className="p-3 rounded-3 align-self-end"
                        style={{
                          background: "linear-gradient(90deg, #38bdf8, #2563eb)",
                          color: "#ffffff",
                          maxWidth: "85%",
                          fontSize: "0.92rem",
                        }}
                      >
                        How does Raft prevent split votes during leader election?
                      </div>
                      <div
                        className="p-3 rounded-3 align-self-start"
                        style={{
                          background: "rgba(11, 17, 32, 0.85)",
                          border: "1px solid rgba(56, 189, 248, 0.2)",
                          color: "#e2e8f0",
                          maxWidth: "90%",
                          fontSize: "0.92rem",
                          lineHeight: 1.55,
                        }}
                      >
                        Raft uses randomized election timeouts so one candidate typically times out first, requests
                        votes, and secures a majority before others start an election.
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CORE FEATURES */}
        <section id="features" className="container py-5">
          <div className="text-center mb-5">
            <h2 className="fw-bold mb-3" style={{ fontSize: "clamp(1.75rem, 3.2vw, 2.4rem)" }}>
              Built for Deep Document Comprehension
            </h2>
            <p className="mx-auto" style={{ color: "#94a3b8", maxWidth: "660px" }}>
              Every AI tool in Nexcript operates directly on the text extracted from your uploaded documents.
            </p>
          </div>

          <div className="row g-4">
            <div className="col-md-6 col-lg-3">
              <div className="nx-surface-card h-100">
                <div className="nx-icon-pill mb-3">
                  <FaFilePdf />
                </div>
                <h3 className="h5 fw-bold mb-2">AI Summary</h3>
                <p className="mb-0" style={{ color: "#cbd5e1", fontSize: "0.95rem", lineHeight: 1.65 }}>
                  Generate chunked, cached study summaries, translate into multiple languages, and export clean PDF notes.
                </p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="nx-surface-card h-100">
                <div className="nx-icon-pill mb-3">
                  <FaLayerGroup />
                </div>
                <h3 className="h5 fw-bold mb-2">AI Flashcards</h3>
                <p className="mb-0" style={{ color: "#cbd5e1", fontSize: "0.95rem", lineHeight: 1.65 }}>
                  Turn dense lecture notes and papers into cached 10-card active recall decks for rapid revision.
                </p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="nx-surface-card h-100">
                <div className="nx-icon-pill mb-3">
                  <FaQuestionCircle />
                </div>
                <h3 className="h5 fw-bold mb-2">AI Quiz</h3>
                <p className="mb-0" style={{ color: "#cbd5e1", fontSize: "0.95rem", lineHeight: 1.65 }}>
                  Practice with 5-question MCQs across Easy, Moderate, and Hard difficulty levels with saved scores.
                </p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="nx-surface-card h-100">
                <div className="nx-icon-pill mb-3">
                  <FaComments />
                </div>
                <h3 className="h5 fw-bold mb-2">AI Document Chat</h3>
                <p className="mb-0" style={{ color: "#cbd5e1", fontSize: "0.95rem", lineHeight: 1.65 }}>
                  Ask questions grounded in your file with Research Assistant and Resume Reviewer modes plus voice input.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* DOCUMENT INTELLIGENCE & HOW IT WORKS */}
        <section id="how-it-works" className="container py-5">
          <div className="row g-4 align-items-stretch">
            <div className="col-lg-6">
              <div className="nx-surface-card h-100">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <div className="nx-icon-pill">
                    <FaShieldAlt />
                  </div>
                  <h2 className="h4 fw-bold mb-0">Document Intelligence Pipeline</h2>
                </div>
                <p style={{ color: "#cbd5e1", lineHeight: 1.7 }}>
                  Nexcript validates every upload by extension and magic-byte signature, extracts selectable text via{" "}
                  <strong>PDF.js</strong> or image text via <strong>Tesseract OCR</strong>, and stores files privately
                  in <strong>MongoDB GridFS</strong> with strict per-user ownership isolation.
                </p>
                <div className="d-flex flex-wrap gap-2 mt-3">
                  <span className="badge text-bg-dark border border-info border-opacity-25 px-3 py-2">
                    Magic-Byte Validation
                  </span>
                  <span className="badge text-bg-dark border border-info border-opacity-25 px-3 py-2">
                    Private Blob Previews
                  </span>
                  <span className="badge text-bg-dark border border-info border-opacity-25 px-3 py-2">
                    JWT Ownership Isolation
                  </span>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="nx-surface-card h-100">
                <h2 className="h4 fw-bold mb-4">How It Works</h2>
                <div className="d-flex flex-column gap-3">
                  <div className="d-flex align-items-start gap-3">
                    <span className="nx-step-badge">1</span>
                    <div>
                      <div className="fw-bold">Upload</div>
                      <div style={{ color: "#cbd5e1", fontSize: "0.94rem" }}>
                        Upload a PDF or image study document up to 10 MB into your private workspace.
                      </div>
                    </div>
                  </div>
                  <div className="d-flex align-items-start gap-3">
                    <span className="nx-step-badge">2</span>
                    <div>
                      <div className="fw-bold">Analyze</div>
                      <div style={{ color: "#cbd5e1", fontSize: "0.94rem" }}>
                        Nexcript extracts text using PDF.js or Tesseract OCR and prepares chunked context.
                      </div>
                    </div>
                  </div>
                  <div className="d-flex align-items-start gap-3">
                    <span className="nx-step-badge">3</span>
                    <div>
                      <div className="fw-bold">Understand</div>
                      <div style={{ color: "#cbd5e1", fontSize: "0.94rem" }}>
                        Generate summaries, flashcards, quizzes, and grounded answers in seconds.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SUPPORTED FORMATS */}
        <section id="formats" className="container py-5">
          <div className="nx-surface-card">
            <div className="row align-items-center g-4">
              <div className="col-lg-5">
                <h2 className="h4 fw-bold mb-2">Supported Document Formats</h2>
                <p className="mb-0" style={{ color: "#cbd5e1", fontSize: "0.95rem", lineHeight: 1.65 }}>
                  Strict file validation ensures reliable text extraction for documents up to 10 MB.
                </p>
              </div>
              <div className="col-lg-7">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <div className="nx-format-chip d-flex align-items-center gap-3">
                      <FaFilePdf style={{ color: "#38bdf8", fontSize: "1.4rem" }} />
                      <div>
                        <div className="fw-bold">PDF (.pdf)</div>
                        <small style={{ color: "#94a3b8" }}>Selectable text via PDF.js</small>
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="nx-format-chip d-flex align-items-center gap-3">
                      <FaImage style={{ color: "#22d3ee", fontSize: "1.4rem" }} />
                      <div>
                        <div className="fw-bold">Images (.png, .jpg, .jpeg)</div>
                        <small style={{ color: "#94a3b8" }}>Text extraction via Tesseract OCR</small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="nx-landing-footer mt-5 py-4">
        <div className="container">
          <div className="row align-items-center gy-3">
            <div className="col-md-5">
              <BrandLogo variant="compact" size="sm" darkSurface animated={false} />
              <p className="mb-0 mt-2" style={{ color: "#94a3b8", fontSize: "0.88rem" }}>
                AI Research and Document Intelligence Assistant — Beyond reading. Into understanding.
              </p>
            </div>
            <div className="col-md-7 d-flex flex-column align-items-md-end gap-2">
              <div className="d-flex flex-wrap gap-4" style={{ fontSize: "0.9rem" }}>
                <a href="#features" className="nx-landing-nav__link">
                  Features
                </a>
                <Link to="/login" className="nx-landing-nav__link">
                  Sign In
                </Link>
                <Link to={getStartedPath} className="nx-landing-nav__link">
                  Get Started
                </Link>
                <a
                  href="https://github.com/Prajin2k/Ai_Research_Assistant"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nx-landing-nav__link"
                >
                  GitHub
                </a>
              </div>
              <AttributionFooter darkSurface className="text-md-end" />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
