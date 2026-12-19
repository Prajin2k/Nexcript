<div align="center">
  <img src="docs/assets/nexcript-logo.svg" alt="Nexcript Logo" width="76" height="76" />
  <h1>Nexcript</h1>
  <p><strong>Beyond reading. Into understanding.</strong></p>
  <p>
    An AI-powered document intelligence and research assistant platform that transforms uploaded PDFs and study images into structured summaries, interactive flashcards, difficulty-tuned quizzes, and document-grounded AI conversations.
  </p>

  <p>
    <a href="https://nexcript.vercel.app/"><strong>Live Demo</strong></a> ·
    <a href="docs/ARCHITECTURE.md"><strong>Architecture</strong></a> ·
    <a href="docs/API.md"><strong>API Reference</strong></a> ·
    <a href="docs/PERFORMANCE.md"><strong>Performance</strong></a> ·
    <a href="https://prajindev.vercel.app/"><strong>Portfolio</strong></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
    <img src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22+" />
    <img src="https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white" alt="Express 5" />
    <img src="https://img.shields.io/badge/MongoDB-Atlas%20%2B%20GridFS-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB Atlas + GridFS" />
    <img src="https://img.shields.io/badge/PDF.js-6.5-EC1C24?style=flat-square" alt="PDF.js" />
    <img src="https://img.shields.io/badge/OCR-Tesseract.js-2563EB?style=flat-square" alt="Tesseract.js OCR" />
    <img src="https://img.shields.io/badge/LLM-Groq-F55036?style=flat-square" alt="Groq LLM" />
  </p>
</div>

---

## Overview

**Nexcript** simplifies academic research and study workflows. Instead of manually sifting through lengthy PDFs or transcribing image-based notes, users upload documents into a private workspace where Nexcript validates file signatures, extracts text via **PDF.js** or **Tesseract.js OCR**, persists files in **MongoDB GridFS**, and powers interactive study tools using **Groq** LLMs.

### Problem & Solution

| Challenge | How Nexcript Addresses It |
|---|---|
| Reading lengthy academic documents takes significant time | Generates chunked, cached AI summaries with multi-language translation and PDF export |
| Study notes in images lack selectable text | Extracts text from PNG, JPG, and JPEG uploads via bounded Tesseract.js OCR workers |
| Preparing active-recall material manually is tedious | Generates 10-card flashcard decks and 5-question MCQ quizzes (`easy`, `moderate`, `hard`) |
| Generic AI chatbots lack your document context | Grounds Q&A in extracted document text with Research Assistant & Resume Reviewer modes |
| Ephemeral cloud containers lose local disk uploads | Streams and stores files privately in MongoDB GridFS with strict per-user ownership checks |

> Nexcript accelerates study and document comprehension as a research companion; it does not replace primary source verification, academic research, or professional judgment.

---

## Core Features

- **Document Upload & Management:** Supports `PDF`, `PNG`, `JPG`, and `JPEG` uploads up to `10 MB` with extension and magic-byte validation, private authenticated Blob previews/downloads, lazy-loaded thumbnails, deferred search, and cascading deletion (`Upload`, `GridFS`, `Chat`, `QuizResult`).
- **PDF Processing (`pdfjs-dist`):** Extracts selectable text across up to `150` pages per document with `isEvalSupported: false`, `verbosity: 0`, and graceful handling of empty, corrupted, or scanned-only PDFs.
- **Optical Character Recognition (`tesseract.js`):** Extracts text from uploaded images behind an `OCR_CONCURRENCY=1` semaphore, image dimension/pixel guards, `45 s` timeout, and clean worker termination.
- **AI Summaries & Translation:** Chunked, cached summarization persisted on the `Upload` record, multi-language translation against an allowlisted language set, and client-side PDF export (`jsPDF`).
- **Document-Grounded AI Chat:** Contextual Q&A over bounded extracted document text (`18,000` chars) with Research Assistant and Resume Reviewer modes, Web Speech API voice input, and atomic MongoDB chat history persistence.
- **Interactive Learning:** 5-question difficulty-tuned MCQ quizzes with score persistence (`QuizResult`) and cached 10-card active-recall flashcard decks.
- **Authentication & Security:** `HS256` JWT authentication, `bcryptjs` password hashing, server-enforced `student` role, strict ownership checks (`findOwnedUpload`), Helmet headers, CORS allowlist, and tiered rate limiters.

---

## Application Previews

| Public Landing Page | User Dashboard |
|---|---|
| ![Nexcript Landing Page](docs/screenshots/landing-page.png) | ![Nexcript Dashboard](docs/screenshots/dashboard.png) |

| AI Document Summary | Document-Grounded AI Chat |
|---|---|
| ![Nexcript AI Summary](docs/screenshots/ai-summary.png) | ![Nexcript AI Chat](docs/screenshots/ai-chat.png) |

<details>
<summary>Additional Views: Quiz, Flashcards, Authentication & Mobile (390×844)</summary>
<br />

| AI Quiz | AI Flashcards |
|---|---|
| ![Nexcript AI Quiz](docs/screenshots/ai-quiz.png) | ![Nexcript AI Flashcards](docs/screenshots/ai-flashcards.png) |

| Authentication | Mobile Responsive (390×844) |
|---|---|
| ![Nexcript Login](docs/screenshots/auth-login.png) | <img src="docs/screenshots/mobile-responsive.png" alt="Nexcript Mobile Responsive Layout" width="320" /> |

</details>

---

## System Architecture

```mermaid
flowchart TB
    User["Student / Researcher"] -->|"HTTPS"| Vercel["Vercel CDN — React 19 + Vite 8 SPA"]
    Vercel -->|"REST + Bearer JWT"| Render["Render — Node.js 22 + Express 5 API"]

    subgraph API["Express Backend Services"]
        Auth["Auth & Ownership\n(JWT HS256, bcryptjs, authz)"]
        Extract["Upload & Extraction\n(Multer 2, PDF.js, Tesseract.js)"]
        AI["Contextual LLM Orchestration\n(Summary, Translation, Quiz, Flashcards, Chat)"]
    end

    Render --> API
    API -->|"Mongoose 9"| Atlas[("MongoDB Atlas\nUsers, Uploads, Conversations, Messages, QuizResults")]
    API -->|"GridFSBucket"| GridFS[("MongoDB GridFS\nPrivate File Storage")]
    AI -->|"OpenAI SDK"| Groq["Groq Cloud LLM"]
```

For detailed **document processing**, **OCR**, **contextual AI**, **GridFS ERD**, **client caching**, and **security** documentation, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/API.md](docs/API.md).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router 7, Bootstrap 5 (PurgeCSS-optimized), Axios, `react-markdown`, `jspdf`, `react-toastify`, `react-icons` |
| **Backend** | Node.js 22 (`>=22.13.0`), Express 5, Mongoose 9, `bcryptjs`, `jsonwebtoken`, Multer 2, Helmet, `cors`, `express-rate-limit` |
| **Database & Storage** | MongoDB Atlas, MongoDB GridFS (`GridFSBucket`) |
| **Document Processing** | `pdfjs-dist` (`6.5.438`), `tesseract.js` (`7.0.0`) |
| **Artificial Intelligence** | Groq Cloud LLM (`openai` SDK, contextual prompt construction, retry/timeout & concurrency semaphore) |
| **Testing & Tooling** | Node.js built-in test runner (`node --test`), Playwright, ESLint, Git & GitHub |
| **Deployment** | Vercel (Frontend + static prerendering), Render (Backend), MongoDB Atlas |

---

## Performance & Benchmarks

Two targeted optimization phases (`392f9ff` and `ba26788`) decoupled the public landing bundle from authenticated code (`Layout`, `axios`, `react-toastify`), purged unused Bootstrap CSS, added per-user `fetchHistory` caching and deduplication, lazy-loaded thumbnails with `IntersectionObserver`, memoized chat markdown items, eliminated `FilesPage` layout shifts, and applied `.lean()` Mongoose queries.

Controlled 5-run median Playwright + CDP measurements on local `vite preview` (not real-user analytics):

| Metric | Baseline | Final (`ba26788`) | Change |
| :--- | ---: | ---: | :--- |
| **Homepage `/` JavaScript** | `303.8 KB` (original) | **`266.4 KB`** | **-12.3%** (`-26.6%` vs Phase 1) |
| **Homepage `/` CSS** | `248.2 KB` (Phase 1) | **`122.6 KB`** (`19.25 KB` gzip) | **-50.6%** |
| **Files Page CLS** | `0.789` (Phase 1) | **`0`** | **CLS eliminated** |
| **Landing `/` Desktop FCP / LCP** | `124 ms` / `152 ms` | **`108 ms` / `136 ms`** | TBT `0 ms`, CLS `0`, Heap `1.67 MB` |
| **Landing `/` Mobile (4× CPU)** | `372 ms` / `596 ms` | **`332 ms` / `556 ms`** | TBT `71 ms`, CLS `0`, Heap `1.66 MB` |

Full benchmark tables, chat memory cycle checks, and production observations are documented in [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

---

## Project Structure

```text
Nexcript/
├── backend/
│   ├── config/          # Env validation, MongoDB & Groq client config
│   ├── controllers/     # Auth, upload, history, AI, translation, quiz, flashcard, chat
│   ├── middleware/      # JWT protect, Multer upload, centralized error handler
│   ├── models/          # User, Upload, Chat, Conversation, Message, QuizResult
│   ├── routes/          # Express API routes
│   ├── scripts/         # GridFS migration, duplicate-chat & index checks
│   ├── services/        # GridFS storage, AI, PDF.js, Tesseract OCR, chunking
│   ├── tests/           # Backend unit, security, PDF.js & OCR test suites
│   ├── utils/           # Authz, safePath, fileValidation, aiHelpers, concurrency
│   └── server.js        # Express app, Helmet, CORS, rate limiters, health/ready
├── frontend/
│   ├── public/          # Favicons, web manifest, og-image.png, robots.txt, sitemap.xml
│   ├── scripts/         # Static prerender script (dist/index.html & dist/app.html)
│   ├── src/
│   │   ├── components/  # BrandLogo, Layout, Navbar, PrivateRoute, ErrorBoundary
│   │   ├── context/     # ThemeContext (light/dark)
│   │   ├── pages/       # LandingPage, Login, Register, Dashboard, Upload, Files, AI pages
│   │   ├── routes/      # AppRoutes (lazy-loaded protected routes)
│   │   ├── services/    # Axios client, per-user history cache, authService
│   │   └── styles/      # theme.css, brand.css, landing.css, auth.css
│   ├── tests/           # Playwright E2E & landing page tests
│   └── vercel.json      # X-Robots-Tag noindex headers & /app.html rewrites
├── docs/
│   ├── assets/          # Official Neural N SVG logo
│   ├── screenshots/     # Application screenshots
│   ├── ARCHITECTURE.md  # System, extraction, AI, GridFS, caching & security docs
│   ├── API.md           # Complete REST API reference
│   └── PERFORMANCE.md   # Controlled benchmarks & optimization details
└── render.yaml          # Render backend blueprint
```

---

## Local Installation & Development

### Prerequisites
- **Node.js** `>=22.13.0` and **npm**
- **MongoDB Atlas** cluster (or local MongoDB replica set)
- **Groq API key**

### 1. Clone & Install
```powershell
git clone https://github.com/Prajin2k/Nexcript.git
cd Nexcript

cd backend
npm ci

cd ..\frontend
npm ci
```

### 2. Environment Variables
Copy `.env.example` in both `backend/` and `frontend/` to `.env`:

**Backend (`backend/.env`):**

| Variable | Purpose | Required | Placeholder Example |
| :--- | :--- | :--- | :--- |
| `PORT` | Express server port | Optional (`5000`) | `5000` |
| `NODE_ENV` | Runtime mode (`development` / `production`) | Required | `development` |
| `TRUST_PROXY` | Reverse proxy hops | Optional (`1`) | `1` |
| `MONGO_URI` | MongoDB connection string | Required | `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<db>?retryWrites=true&w=majority` |
| `JWT_SECRET` | Secret for signing `HS256` JWTs | Required | `replace-with-strong-random-secret` |
| `GROQ_API_KEY` | Groq API key | Required | `gsk_replace-with-your-groq-api-key` |
| `FRONTEND_URL` | Allowed CORS origin(s), no trailing slash | Required | `http://localhost:5173` |
| `STORAGE_BACKEND` | `gridfs` (recommended) or `local` | Optional (`gridfs`) | `gridfs` |
| `OCR_CONCURRENCY` | Max concurrent Tesseract workers | Optional (`1`) | `1` |
| `MAX_IMAGE_PIXELS` | Max image pixel count before OCR | Optional (`12000000`) | `12000000` |

> **MongoDB URI Encoding Note:** Special characters in MongoDB credentials must be percent-encoded (for example, encode `@` in a password as `%40`). An unencoded `@` in the password causes `Invalid connection string` errors.

**Frontend (`frontend/.env`):**

| Variable | Purpose | Required | Placeholder Example |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | Backend origin (no trailing slash; `/api` is appended) | Required in prod builds | `http://localhost:5000` |

### 3. Run Locally
```powershell
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

---

## V2 backend changes

[Workspace and learning guide](docs/WORKSPACE.md) · [API](docs/API.md) · [Browser captures](docs/WORKSPACE.md#browser-evidence)

[Worker and semantic search setup](docs/PROCESSING.md) covers optional Redis delivery, page OCR, private previews, MiniLM, migrations, benchmarks and rollback. These features are disabled by default. The deployment notes below describe the earlier configuration.

Read the [release and migration guide](docs/V2.md) and [API reference](docs/API.md) before upgrading. Chat writes and cascading deletion require a replica set. The coordinated client update enables private quiz answers, signed-in session revocation and paginated document lists.

## Testing & Quality Assurance

| Check | Command | Scope & Notes | Result |
| :--- | :--- | :--- | :--- |
| **Backend Unit & Security** | `cd backend; npm test` | Coverage includes (auth, IDOR, AI helpers, PDF.js single/multi/scanned/0-byte/corrupt, Tesseract corrupt JPEG, path traversal) with mocked DB/AI | **60/60 passed** |
| **Frontend Lint** | `cd frontend; npm run lint` | ESLint across `frontend/src` | **Passed** |
| **Frontend Build & Prerender** | `cd frontend; npm run build` | Vite production bundle + `scripts/prerender.mjs` (`dist/index.html` + `dist/app.html`) | **Passed** |
| **Playwright E2E & Landing** | `cd frontend; npm run test:e2e` | Mocked `/api/**` E2E + public landing page + `robots` metadata checks | **13/13 passed** |
| **Replica set integration** | `cd backend; npm run test:integration` | Isolated MongoDB, real Redis, GridFS, OCR, local embeddings and simulated generation | **Passed** |

---

## Production Deployment & Known Limitations

- **Frontend (Vercel):** Deployed at **https://nexcript.vercel.app/**. `vite build && node scripts/prerender.mjs` serves prerendered HTML at `/` (`index, follow`) and `app.html` (`X-Robots-Tag: noindex, nofollow`) for `/login`, `/register`, and all private routes.
- **Backend (Render):** Deployed at **https://ai-research-assistant-api-2izf.onrender.com/** (`GET /api/health` → `200`, `GET /api/ready` → `200 {"status":"ready","database":"connected"}`).
- **Known Limitations:**
  - **Render Free-Tier Cold Starts:** Initial backend requests after inactivity incur wake-up latency (~19–30 s observed; varies by container state).
  - **Scanned PDFs with workers disabled:** `pdfjs-dist` extracts selectable text only; image-only scanned PDFs do not run automatic PDF-to-image OCR.
  - **File & Context Limits:** Uploads are capped at `10 MB`, PDF extraction at `150` pages, and AI context windows are bounded (`7,000` chars per summary chunk, `18,000` chars for chat).
  - **External AI Dependency:** Subject to Groq API rate limits and availability; AI outputs should be verified against source documents.

---

## Developer Attribution

Developed independently by **Prajin M** — Software & AI Developer.

- **Portfolio:** [https://prajindev.vercel.app/](https://prajindev.vercel.app/)
- **GitHub:** [https://github.com/Prajin2k](https://github.com/Prajin2k)
- **LinkedIn:** [https://www.linkedin.com/in/prajin2k/](https://www.linkedin.com/in/prajin2k/)

## Research and release review

Open **Research** after signing in. Select up to five of your own files, ask a question, compare documents or draft a study plan. Inspect the actual passage before relying on a finding. A saved plan is separate from the flashcard schedule. See the [research API](docs/API.md), [architecture](docs/ARCHITECTURE.md) and [release gates, migration and rollback](docs/RELEASE.md). This branch requires staging verification before release.
