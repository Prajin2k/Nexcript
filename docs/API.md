# Nexcript API Reference

See [worker and retrieval operations](PROCESSING.md) for the opt-in flow. The synchronous extraction and context limits below apply to the legacy path.

With workers enabled, new uploads return `202`. Identical owner-scoped uploads reuse the existing record. Under `/api/documents/:id`, authenticated GET routes include `status` (processing, indexing and summary state), `thumbnail` (private JPEG when available) and `summary`. POST actions include `cancel`, `retry` and `reindex`. Poll status after acceptance. A failed or cancelled duplicate requires explicit retry. Grounded chat includes numbered references and a citations array with page, method and excerpt. Legacy text may have no page.

Base URL:
- Local development: `http://localhost:5000/api`
- Production (Render): `https://ai-research-assistant-api-2izf.onrender.com/api`

All protected endpoints require `Authorization: Bearer <token>`. Malformed MongoDB `ObjectId` parameters return `400`, and nonexistent or unowned resources return `404`.

---

## Health & Readiness

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Liveness probe (`200 {"status":"ok"}`) |
| `GET` | `/api/ready` | Public | Readiness probe checking MongoDB connection (`200` connected / `503` disconnected) |

---

## Authentication (`/api/auth`)

Rate limit: `25` requests / 15 min.

### `POST /api/auth/register`
- **Purpose:** Register a new user (server enforces `role: "student"`).
- **Body (JSON):** `{ "name": "string", "email": "string", "password": "string" }`
- **Responses:** `201` with user info (password hash excluded); `400` validation error / duplicate email.

### `POST /api/auth/login`
- **Purpose:** Authenticate user and issue a `7d` JWT.
- **Body (JSON):** `{ "email": "string", "password": "string" }`
- **Responses:** `200` `{ token, user }`; `400`/`401` invalid credentials.

---

## Document Upload & File Access (`/api/upload`)

Upload writes allow 20 requests and reads allow 100 per 15 minutes.

### `POST /api/upload/pdf`
- **Purpose:** Upload a PDF, PNG, JPG, or JPEG (`<= 10 MB`), validate extension & magic bytes, extract text (`PDF.js` or `Tesseract OCR`), store binary in GridFS (or local), and create an `Upload` record.
- **Auth:** Required (`Bearer` JWT).
- **Upload Format:** `multipart/form-data` with field name `pdf`.
- **Responses:**
  - `201` `{ message, upload, warning? }`
  - `400` empty file, unsupported/spoofed file type, corrupted PDF, or oversized image dimensions/pixels
  - `503` OCR queue full (`MAX_OCR_QUEUE=5`)
  - `504` OCR timeout (`45s`)

### `GET /api/upload/file/:id`
- **Purpose:** Stream the authenticated user's uploaded file from GridFS (or local storage) for private preview or download.
- **Auth:** Required (`Bearer` JWT + ownership check).
- **Query Params:** `?download=1` sets `Content-Disposition: attachment`.
- **Responses:** `200` binary stream; `400` invalid ID; `404` not found / not owned.

### `POST /api/upload/save-notes`
- **Purpose:** Save user notes associated with a document.
- **Auth:** Required (`Bearer` JWT).

---

## History & File Management (`/api/history`)

### `GET /api/history`
- **Purpose:** List the authenticated user's uploaded documents sorted newest-first (lightweight metadata projection).
- **Auth:** Required (`Bearer` JWT).
- **Query Params (optional):** `page` (`>= 1`), `limit` (`1..100`, default `20`). Defaults to page one. See pagination below.
- **Responses:** `200` array of upload metadata objects.

### `DELETE /api/history/:id`
- **Purpose:** Delete an owned upload, its GridFS/local binary, and all associated `Chat` and `QuizResult` records.
- **Auth:** Required (`Bearer` JWT + ownership check).
- **Responses:** `200` `{ message: "File deleted successfully" }`; `400`/`404`.

---

## AI Summaries & Translation (`/api/ai`)

Rate limit: `40` requests / 15 min.

### `POST /api/ai/summary/:id`
- **Purpose:** Return cached `upload.summary` or generate a new chunked summary via Groq and persist it.
- **Auth:** Required (`Bearer` JWT + ownership check).
- **Responses:** `200` `{ summary, summaryStatus, processing, warning }`; `400` no readable text; `429` AI rate limit; `504` AI timeout.

### `POST /api/ai/translate`
- **Purpose:** Translate summary text into an allowlisted target language via Groq.
- **Auth:** Required (`Bearer` JWT).
- **Body (JSON):** `{ "text": "string", "language": "string" }`
- **Responses:** `200` `{ translation }`; `400` unsupported language or invalid input.

---

## Document Chat (`/api/chat`)

Rate limit: `40` requests / 15 min.

### `GET /api/chat/:id`
- **Purpose:** Retrieve persisted conversation messages for an owned document in chronological pages.
- **Auth:** Required (`Bearer` JWT + ownership check).
- **Responses:** `200` array of `{ sender, text }` messages (empty array if no chat yet).

### `POST /api/chat/:id`
- **Purpose:** Answer a user question grounded in `upload.extractedText` (supports Research Assistant and Resume Reviewer modes) and atomically persist the turn.
- **Auth:** Required (`Bearer` JWT + ownership check).
- **Body (JSON):** `{ "question": "string" }` (`<= 2000` chars).
- **Responses:** `200` `{ answer }`; `400` empty/oversized question or no readable text; `429`/`504`.

---

## Quizzes & Flashcards (`/api/quiz`, `/api/quiz-results`, `/api/flashcards`)

### `GET /api/quiz/:id`
- **Purpose:** Generate a 5-question MCQ quiz from the owned document (`aiLimiter`).
- **Auth:** Required (`Bearer` JWT + ownership check).
- **Query Params:** `?difficulty=easy|moderate|hard`.
- **Responses:** `200` `{ difficulty, attemptId, quiz: [{ id, question, options }], warning }`.

### `POST /api/quiz-results/save`
- **Purpose:** Submit `{ fileId, attemptId, answers: [{id, option}] }` in question order. The server calculates the score. Legacy `{fileId, score, total}` submissions are explicitly unverified.
- **Auth:** Required (`Bearer` JWT).
- **Responses:** `201` graded result with correctAnswers after submission, or an unverified legacy result.

### `POST /api/quiz-automation/result`
- **Purpose:** Authenticated placeholder route (external webhook removed; returns `200` disabled notice).
- **Auth:** Required (`Bearer` JWT).

### `GET /api/flashcards/:id`
- **Purpose:** Return cached `upload.flashcards` or generate and persist a 10-card deck via Groq (`aiLimiter`).
- **Auth:** Required (`Bearer` JWT + ownership check).
- **Responses:** `200` `{ flashcards: [...] }`.

## V2 authenticated routes and pagination

All paths below start with /api. Collection responses remain arrays. Supply page (default 1) and limit (default 20, maximum 100). X-Page, X-Page-Size and X-Total-Count describe the result. Documents and results sort newest first with an ID tie-breaker. Chat messages sort by ascending position. See [V2 operations](V2.md) for release requirements, failure codes and rate limits.

| Method | Path | Contract |
| --- | --- | --- |
| POST | /auth/logout | Revoke the current bearer token, return 204 |
| GET | /documents | Metadata page, also available at /history |
| GET | /documents/:id | Owned metadata |
| GET | /documents/:id/content | Extracted text, notes, summary and processing metadata |
| GET | /documents/:id/status | Processing and summary status, unknown for old records |
| GET | /documents/:id/preview | Authenticated preview, download=1 for attachment |
| PATCH | /documents/:id | Only title, up to 255 characters |
| DELETE | /documents/:id | Same cascade as DELETE /history/:id |
| GET | /conversations | New and migrated conversation metadata by last activity |
| GET | /quiz-results | Submitted results without private answer data |

GET /chat/:id uses the same page parameters. POST /chat/:id accepts an optional UUID requestId for retry deduplication. Translation accepts up to 10,000 characters. AI responses can include a warning about incomplete context.

## Workspace and study endpoints

All routes below are relative to /api and require the owner's Bearer token. See [workflow and streaming contract](WORKSPACE.md). IDs are MongoDB object IDs. Invalid input returns 400, missing or unowned resources 404 and conflicting versions or duplicate names 409.

| Method | Path | Request |
|---|---|---|
| GET | /workspace/library | q, folder (ID or none), type, state, index, sort and page |
| GET / POST | /workspace/folders | List with counts or send name and optional id to rename |
| DELETE | /workspace/folders/:id | Unassign contents |
| PATCH | /workspace/move/:id | folder ID or null |
| GET / POST | /workspace/threads/:file | page or name and optional id |
| DELETE | /workspace/threads/:file/:id | Delete named thread and messages |
| GET | /chat/:file/:thread | page, limit |
| GET / PUT | /learning/preferences | language, zone, goal |
| GET | /learning/dashboard | Bounded recent activity and metrics |
| GET | /learning/cards/:file | Existing cards and schedules |
| GET / POST | /learning/reviews | page or file, card, outcome, key (UUID), version |
| PATCH | /learning/schedule/:id | due (YYYY-MM-DD), version |
| GET / POST | /learning/notes | page and optional file or source selection plus title |
| DELETE | /learning/notes/:id | Remove one note |
| POST | /learning/exams | Source selection plus mode, count, difficulty and minutes |
| GET / PATCH | /learning/exams/:id | Resume or send revision, choices and finish |

Source selection requires file, language, from and to (inclusive page numbers), with optional topic. Exam choices use original question order and empty strings for unanswered items. The original quiz-results/save route cannot grade exam attempts.

## Research and learning updates

All routes below require the existing bearer session. POST /api/research accepts a new UUID key, files (1–5 distinct owned ObjectId strings), question (1–800 characters) and mode (answer, compare, synthesis or plan). Comparison needs two files. Optional fields are criteria (160 characters), language (English, Tamil, Tanglish), days (1–14), minutes per day (10–240), exam (ISO calendar date) and explain (boolean, off by default). A second request with the same key and inputs returns the retained execution. A changed payload conflicts. Do not reuse keys after deletion or expiry.

GET /api/research?page=1 lists ten recent executions per page. GET /api/research/:key returns status and timestamped steps. Poll at a modest rate while the original request runs. Completed and partial reports may include findings, exact excerpts, missing file IDs, usage or a plan. A stale report hides its result. POST /api/research/:key/cancel requests interruption. POST /api/research/:key/save retains a completed plan. DELETE /api/research/:key removes one execution. Both retention and deletion require a JSON body with confirm set to true. Clients should handle 400 for invalid input, 401 for session failure, 404 for unavailable resources, 409 for conflicts and 429 for rate limits.

PUT /api/learning/decisions takes file, key and state (done or dismissed). GET /api/learning/dashboard returns recent decisions and a calendar based on retained reviews and submitted graded attempts. POST /api/learning/exams accepts format mcq (default) or boolean. Short answers are private self-checks in the flashcard UI and have no score endpoint. New notes can include skipped page numbers. Older notes may lack coverage metadata.

For a per-document label correction, send state label, key "topic:" followed by the exact original label, and alias (up to 80 characters) to the same decisions route. Give two labels the same alias to group the displayed evidence. The dashboard returns originals, preserves graded attempts and uses the first original label for exact-source navigation.
