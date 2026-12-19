# Nexcript System Architecture

This document describes the verified architecture of **Nexcript** across the React frontend, Express backend, document processing and OCR pipelines, contextual AI workflows, MongoDB + GridFS data layer, caching, and security controls.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    User["Student / Researcher"] -->|"HTTPS"| Vercel["Vercel CDN — React 19 + Vite 8 SPA"]
    Vercel -->|"REST + Bearer JWT"| Render["Render — Node.js 22 + Express 5 API"]

    subgraph API["Express Backend Services"]
        Auth["Auth & Ownership Guard\n(JWT HS256, bcryptjs, authz)"]
        Upload["Upload & Extraction\n(Multer 2, PDF.js, Tesseract.js)"]
        AI["Contextual AI Orchestration\n(Summary, Translation, Quiz, Flashcards, Chat)"]
        History["History & File Streaming\n(GridFS / Local)"]
    end

    Render --> API
    API -->|"Mongoose 9"| Atlas[("MongoDB Atlas\nUsers, Uploads, Conversations, Messages, QuizResults")]
    API -->|"GridFSBucket"| GridFS[("MongoDB GridFS\nPrivate File Binary Chunks")]
    AI -->|"OpenAI-Compatible SDK"| Groq["Groq Cloud LLM"]
```

---

## 2. Document Processing & OCR Pipeline

Uploads are handled via `POST /api/upload/pdf` (`upload.single("pdf")`, field name `pdf` for both PDFs and supported images).

```mermaid
flowchart TD
    A["Client selects PDF / PNG / JPG / JPEG (<= 10 MB)"] --> B["Multer disk temp + JWT protect"]
    B --> C["Extension + Magic-Byte Validation"]
    C -->|Invalid| E1["400 Bad Request + temp cleanup"]
    C -->|Valid PDF| D1["pdfService.extractPDFText\n(pdfjs-dist, isEvalSupported: false, max 150 pages)"]
    C -->|Valid Image| D2["Dimension & Pixel Guard\n(MAX_IMAGE_DIMENSION, MAX_IMAGE_PIXELS)"]
    D2 --> D3["ocrService.extractImageText\n(Tesseract.js 'eng' worker, OCR_CONCURRENCY=1, 45s timeout)"]
    D1 -->|Corrupted / 0-byte| E1
    D1 -->|Selectable text or empty scanned PDF| F["Store binary in MongoDB GridFS (or local)"]
    D3 -->|Corrupted / Timeout / Busy| E2["400 / 503 / 504 + worker & temp cleanup"]
    D3 -->|Extracted text or empty| F
    F --> G["Create Upload document in MongoDB + remove temp file"]
    G --> H["201 Created (ready for AI features or warning if no readable text)"]
```

### Verified Extraction Behavior
- **Single-Page & Multi-Page PDFs:** `pdfService.js` reads up to `150` pages per document using `pdfjs-dist/legacy/build/pdf.mjs` (`isEvalSupported: false`, `verbosity: 0`, `useSystemFonts: true`), calls `page.cleanup?.()` per page, and destroys the PDF document in `finally`.
- **Scanned / Blank-Text PDFs:** `pdfjs-dist` extracts selectable text only. Scanned image-only PDFs do **not** trigger automatic PDF-to-image OCR; instead, the upload succeeds with an informative warning (`"File uploaded, but no selectable text was found (this may be a scanned/image-based PDF)."`).
- **Empty & Corrupted PDFs:** Zero-byte or malformed/encrypted PDFs throw a `400` error (`"Uploaded PDF file is empty."` or `"Could not read PDF file. It may be corrupted, encrypted, or malformed."`).
- **Image OCR:** `ocrService.js` checks image dimensions (`MAX_IMAGE_DIMENSION` and `env.MAX_IMAGE_PIXELS`) before queuing a `tesseract.js` (`eng`) worker behind `ocrSemaphore` (`OCR_CONCURRENCY=1`, `MAX_OCR_QUEUE=5`, `OCR_TIMEOUT_MS=45000`). Workers are terminated in `finally` and on server shutdown.

---

## 3. Contextual AI Processing Architecture

Nexcript uses **contextual LLM processing** via the Groq OpenAI-compatible SDK (`openai`), **not** vector embeddings or semantic Retrieval-Augmented Generation (RAG). `backend/services/ragService.js` is an empty placeholder file.

### AI Summarization (`POST /api/ai/summary/:id`)
1. Authenticates user (`protect`) and verifies document ownership (`findOwnedUpload`).
2. Returns cached `upload.summary` unless flagged partial.
3. Otherwise splits `upload.extractedText` into bounded chunks (`chunkService.js`), sanitizes untrusted document text (`sanitizePromptText`, 7,000 chars per call), and calls `generateAISummary` through `aiSemaphore` with retry/timeout (`withRetryAndTimeout`, 30s timeout, 2 retries).
4. Combines chunk summaries when needed, persists `upload.summary`, and returns the Markdown summary.

### Document Chat (`POST /api/chat/:id` & `GET /api/chat/:id`)
1. Verifies JWT and ownership (`findOwnedUpload`).
2. Sanitizes `upload.extractedText` (bounded to `18,000` characters) and detects whether the user's question is resume/career-related or general research.
3. Sends system instructions + delimited untrusted document text + user question to Groq under `aiSemaphore`.
4. Store a pair of messages and advance the conversation count in one MongoDB transaction. See [V2 operations](V2.md) for migration, indexes, tracing and rollback.

### Quiz & Flashcard Generation (`GET /api/quiz/:id`, `GET /api/flashcards/:id`)
- **Quizzes:** Supports `difficulty` (`easy`, `moderate`, `hard`), prompts Groq for structured 5-question MCQ JSON, parses/validates the JSON (`aiHelpers`), and returns questions. Scores are saved via `POST /api/quiz-results/save` into `QuizResult`.
- **Flashcards:** Returns cached `upload.flashcards` if present; otherwise generates a 10-card JSON deck, validates structure, persists to `Upload.flashcards`, and returns it.
- **Translation (`POST /api/ai/translate`):** Validates target language against an allowlist and translates summary text via Groq.

---

## 4. Database & GridFS Architecture

```mermaid
erDiagram
    USER ||--o{ UPLOAD : owns
    USER ||--o{ QUIZ_RESULT : submits
    UPLOAD ||--o{ CHAT : legacy
    UPLOAD ||--o| CONVERSATION : has
    CONVERSATION ||--o{ MESSAGE : contains
    UPLOAD ||--o{ QUIZ_RESULT : evaluated_on
    UPLOAD ||--o| GRIDFS_FILE : stored_in

    USER {
        ObjectId _id
        string name
        string email
        string password
        string role
    }
    UPLOAD {
        ObjectId _id
        ObjectId user
        string title
        string fileUrl
        string storageBackend
        string storageId
        string mimeType
        number sizeBytes
        string fileType
        string extractedText
        object processing
        string summaryStatus
        string summary
        array flashcards
    }
    CHAT {
        ObjectId _id
        ObjectId fileId
        array messages
    }
    QUIZ_RESULT {
        ObjectId _id
        ObjectId user
        ObjectId file
        string state
        number score
        number total
        number percentage
    }
    GRIDFS_FILE {
        ObjectId _id
        string filename
        string contentType
        object metadata
    }
```

- **Why GridFS:** Ephemeral container filesystems (such as Render) lose local disk uploads across deploys/restarts. Storing binaries in MongoDB GridFS (`STORAGE_BACKEND=gridfs`) keeps files persistent and streams them through authenticated `GET /api/upload/file/:id` responses (never via public `/uploads`).
- **Deletion cleanup** removes related database records in one transaction, then removes the binary.

---

## 5. Frontend Caching & Request Deduplication

Implemented in [frontend/src/services/api.js](file:///d:/Project/Nexcript/frontend/src/services/api.js) (in-memory, client-side — not Redis):
- **What Is Cached:** `GET /history` metadata list via `fetchHistory({ force, signal })`.
- **Cache Key & Isolation:** Keyed by `${token}:${"/history"}` so switching users or logging out never leaks cached data across accounts.
- **Bounded TTL & Size:** `30,000 ms` TTL and `MAX_CACHE_ENTRIES = 20` (evicts oldest entry when full).
- **In-Flight Deduplication:** Concurrent mounts (e.g., `Dashboard`, `FilesPage`, `SelectFilePage`) share a single `inFlightGets` Promise instead of firing duplicate requests.
- **Invalidation & Failure Handling:** Automatically clears cache and in-flight map on any non-`GET` mutation (`POST`, `PUT`, `PATCH`, `DELETE`), on `401` responses, and on `logoutHandler` (`clearApiCache()`). Failed requests remove the `inFlightGets` entry in `finally` so retries succeed cleanly.

---

## 6. Security Controls

- **Authentication & Passwords:** `bcryptjs` password hashing and `HS256` JWT (`7d` expiry), server-enforced `role: "student"` on registration.
- **Authorization:** Every document, AI, chat, quiz, flashcard, and history route enforces `protect` + `findOwnedUpload` (returns `400` on invalid `ObjectId`, `404` on missing or unowned resources).
- **PDF.js & Upload Hardening:** `pdfjs-dist@6.5.438` (upgraded from `5.7.284`), `isEvalSupported: false`, `verbosity: 0`, magic-byte signature validation (`%PDF-`, PNG, JPEG), 10 MB Multer limit, and image pixel/dimension caps.
- **HTTP & Rate Limiting:** Helmet security headers, strict `FRONTEND_URL` CORS allowlist, `2mb` JSON/URL-encoded body limits, and tiered `express-rate-limit` limiters (global `150`, auth `25`, AI `40`, upload `20` per 15 min).
- **SEO & Crawler Privacy:** Public landing page `/` is statically prerendered (`index, follow`), while `/login`, `/register`, and all authenticated routes serve `app.html` with `X-Robots-Tag: noindex, nofollow` and `<meta name="robots" content="noindex, nofollow" />`.
