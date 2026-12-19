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

## 2. Optional background processing

```mermaid
flowchart TD
  API[Authenticated upload] --> Store[GridFS and Upload work record]
  Store --> Dispatch[Publish or reconcile]
  Dispatch --> Redis[BullMQ on Redis]
  Redis --> Worker[Document worker]
  Worker --> Pages[PDF text or page OCR]
  Pages --> Metadata[Offsets, quality and private thumbnail]
  Metadata --> Search[Embed and publish chunk revision]
  Metadata --> Summary[Requested section summaries and reduction]
  API --> Status[Owner status polling]
  Status --> Store
```

## 3. Evidence selection

The API checks the owner and document before searching its active revision. Cosine and term candidates are fused, reranked and deduplicated. The server verifies quoted evidence and resolves page numbers. The [operations guide](PROCESSING.md) describes limits, fallback behavior and testing.

### Synchronous and legacy paths

#### AI Summarization (`POST /api/ai/summary/:id`)
1. Authenticates user (`protect`) and verifies document ownership (`findOwnedUpload`).
2. Returns cached `upload.summary` unless flagged partial.
3. Otherwise splits `upload.extractedText` into bounded chunks (`chunkService.js`), sanitizes untrusted document text (`sanitizePromptText`, 7,000 chars per call), and calls `generateAISummary` through `aiSemaphore` with retry/timeout (`withRetryAndTimeout`, 30s timeout, 2 retries).
4. Combines chunk summaries when needed, persists `upload.summary`, and returns the Markdown summary.

#### Document Chat (`POST /api/chat/:id` & `GET /api/chat/:id`)
1. Verifies JWT and ownership (`findOwnedUpload`).
2. Sanitizes `upload.extractedText` (bounded to `18,000` characters) and detects whether the user's question is resume/career-related or general research.
3. Sends system instructions + delimited untrusted document text + user question to Groq under `aiSemaphore`.
4. Store a pair of messages and advance the conversation count in one MongoDB transaction. See [V2 operations](V2.md) for migration, indexes, tracing and rollback.

#### Quiz & Flashcard Generation (`GET /api/quiz/:id`, `GET /api/flashcards/:id`)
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

## Workspace and study data flow

```mermaid
flowchart TD
  Client[React workspace] --> Query[TanStack Query]
  Query --> Owned[Owner-scoped API]
  Client --> Stream[Authenticated Fetch stream]
  Stream --> Evidence[Grounded claims or legacy response]
  Evidence --> History[Transactional message pair]
  Owned --> Reader[Private blob and PDF.js reader]
  Owned --> Materials[Evidence selection]
  Materials --> Notes[Saved notes]
  Materials --> Exam[Private question snapshot]
  Exam --> Grade[Server grading]
  Owned --> Cards[Review and schedule transaction]
  Cards --> Dashboard[Study dashboard]
  Grade --> Dashboard
```

See [workspace and study operations](WORKSPACE.md) for limits and rollback.

## Research execution

```mermaid
flowchart TD
  U[Research form] --> A[Validate session and file ownership]
  A --> B[Reserve quota and run key]
  B --> C{Requested mode}
  C -->|Research| D[Search each selected file]
  D --> E[Generate findings or show excerpts]
  E --> F[Verify quotes against current sources]
  C -->|Plan| G[Read recent learning evidence]
  G --> H[Build calendar and optional explanation]
  F --> I[Publish under transaction]
  H --> I
  I --> J[Owner history]
  J --> K[Confirm retention or deletion]
```

The server chooses the sequence. The model cannot invoke arbitrary tools. See backend/research/tools.js for the frozen registry, Zod inputs and outputs, deadlines and duplicate guards. Search uses isolated retrieval per document, at most two 850-character passages each. Unindexed material uses a 60,000-character prefix and may use opening passages for comparison. Synthesis requests a maximum of five findings with up to three citations each. Relationships require different documents. Possible conflicts involving OCR are withheld. The verification service reopens owned text or checks the current chunk revision. This validates provenance only. Matching text can still be irrelevant or misinterpreted.

Plans combine due cards, open exams, repeated errors and selected readings. The optional AI explanation receives the goal and activity labels. It cannot change the calendar. All tools read or draft. Saving and deleting use separate authenticated routes. A confirmed save retains a snapshot. The execution record itself is written automatically.

One active execution per user depends on installed unique indexes. Each process allows three active and four waiting, a 1.5-second queue wait, 28-second execution budget and seven distinct invocations. At most one generation per run, with 1,500 output tokens for research or 450 for plan explanations. A hashed hourly counter limits starts to 20 even after deleting history. The counter is separate from IP limits. Generation failure degrades to excerpts or a draft. The client can stop locally and request cancellation. A status predicate protects publication across replicas. In-flight provider work on another process may continue until its deadline. A subsequent request marks abandoned runs older than 35 seconds failed. There is no autonomous retry after process loss.

See [release review](RELEASE.md) for the deployment boundary and retention periods.
