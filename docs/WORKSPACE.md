# Workspace and personalized learning

## Reading and research

Open Library or use Open workspace from an existing file. /library filters twelve projected uploads per page. Lists use a 300 ms search debounce, exact folder, file type and extraction or indexing states. Last updated means the MongoDB document modification time, not a view counter. Folder names are normalized and unique within an account. Folders are flat, limited to 200 per owner. Removing one unsets the assignment transactionally. Deleting a document also removes its study records and conversations.

Open /workspace/:id to read and ask questions. The reader retrieves the protected upload as a temporary blob, revokes its URL on unmount and renders one PDF.js page at a time. Text selection and Find next operate on native PDF text. Images have a zoomable preview. Select a verified citation to open its page and inspect its excerpt. No guessed text coordinates or fabricated legacy page numbers. OCR text may differ from the image. Use the width slider or arrow keys on desktop. At 950 px and below, switch between Reader and the tools. Panel preferences stay in the browser. Drafts are in memory per conversation. Leaving the workspace can discard them.

Named threads store the owning file on Conversation. The original conversation still uses the upload ID and remains available. Rename and deletion target named threads. The client reads pages of 20 messages, newest page first. It uses TanStack Query with in-memory caching, 15 s default freshness, no automatic retries, request cancellation and mutation invalidation. Session changes clear the cache. The client polls active document work every three seconds while visible. Details contains the processing controls.

## Chat protocol

POST /api/chat/:id accepts question and optional thread ID, UUID requestId, language and stream. Without streaming the prior JSON response remains supported. With stream enabled, authenticated Fetch reads newline-delimited JSON objects with type and data.

| Event | Data |
|---|---|
| started | Request ID |
| delta | Provider text or a completed source-validated claim |
| citations | Final server-resolved source metadata |
| complete | Persisted answer with citation list and mode |
| error | Generation interrupted |
| cancelled | Cancellation when the connection is still writable |

The reader treats partial text as a draft. History receives a complete pair only. A lost connection may follow a successful commit. Retry reuses the request ID for storage deduplication. Regenerate creates a separate turn. Stop aborts the fetch, and Express propagates disconnect through the semaphore and provider signal. A closed connection cannot receive a final cancellation event. Structured evidence is validated before a claim is emitted. A full claim may take much longer than the first provider token. Switch off Stream for buffered hosting. Check proxy buffering, idle limits, disconnect propagation and provider support on staging.

## Study workflows

Open /learn for the dashboard or /learn/:id for one document. Practice and Assessment use one to ten MCQs from selected pages. Zero minutes disables the timer. The API validates a matching document and source excerpt for each generated question. Question and answer snapshots remain private until grading. Practice locks each answered item and displays feedback immediately. Assessment keeps answers private until final submission. The client saves selections with optimistic revision checks. After expiry, opening the attempt and submitting grades only previously saved choices. Expiry does not run a background submission. Missing answers score zero and are reported separately. The server compares exact options. Generated questions, answer keys and explanations can still be incorrect.

Notes use a user-defined title, page range and optional exact topic. The server samples up to eight passages with a combined text budget of 8,000 characters and validates direct quotes. It saves successful notes by owner, file and request/content hash. A repeat read of identical inputs reuses the stored note. Partial coverage is reported. Legacy text has no verified page. No automatic syllabus structure is assumed. Use English, Tamil or Tanglish (Tamil in Latin script). Preferences apply to workspace chat, notes, exams and card translation. Summary translation remains an explicit action. Check technical translations against original excerpts.

### Transparent metrics

Only graded attempts with submission dates contribute quiz activity. Legacy unverified scores and page views never count. Topic labels use an exact user-selected document phrase or up to six words from the first clause of a verified excerpt. Version 1 normalizes punctuation, case and whitespace within a document. These are passage labels and may split related concepts. Attempts lacking evidence contribute to totals but have no inferred topic.

Topic accuracy is correct divided by answered questions. Require three answers across two distinct attempts. Below that display insufficient data. Weak requires rounded accuracy under 60% and at least two errors among the latest five answers. Strong requires at least 80% and at most one recent miss. Otherwise show developing. Ratings describe observed performance only.

The dashboard reads at most 100 recent graded attempts, 500 reviews, 50 scheduled cards and ten unfinished exams, with 15 recent activity entries and up to 100 topics. Counts and longest streak are windowed. Calendar days are derived from server timestamps in the selected IANA timezone (initially Asia/Kolkata). The current streak can end today or yesterday. A timezone change reinterprets timestamps. Scheduled dates remain local calendar dates. Each graded submission or card rating contributes one daily activity. Multiple events on the same date count once for streaks.

### Scheduling

Start with existing generated cards. Review outcomes use the actual study date, including late sessions. Given the previous interval n in days, use the following rules, capped at 365 days.

| Rating | New interval |
|---|---|
| Again | 1 day and increment lapses |
| Hard | max(2, ceil(1.2 × n)) |
| Good | max(3, 2 × n) |
| Easy | max(5, 3 × n) |

The client submits an outcome, current version and UUID. A transaction appends a review and updates one schedule. Duplicate IDs return the prior result and stale versions conflict. Rescheduling does not add a review. Suggestions prioritize due and overdue reviews, then unfinished exams and weak topics. Dismissal lasts until the view is closed. There is no notification service or prediction of academic ability.

## Database and release

Use the existing replica set and [processing prerequisites](PROCESSING.md). No new environment variables or paid services are required. Keep the older migration order, then from backend run `node scripts/migrate-study-v1.js --dry-run`. This reports collections and counts without creating indexes or copying records. Back up data and rehearse the upgrade on staging before an approved `node scripts/migrate-study-v1.js --apply`. Create the indexes before allowing traffic. The script is repeatable and does not drop indexes.

- Upload adds an optional folder reference and owner/folder/date index. Conversation adds file, name and owner/file/activity index. QuizResult adds question topics and explanations, mode, deadline, revision, hidden draft, unanswered count and an owner/state/submission index.
- Folder enforces owner/key uniqueness. Preferences has one record per owner. Schedule has one record per owner/file/card and a due-date index. Review enforces owner/request and owner/file/card/version uniqueness and indexes review time. StudyNote enforces owner/file/hash uniqueness and indexes creation time.
- All routes use the authenticated owner. MongoDB transactions require a replica set. No document bodies or answer keys belong in application logs. Deleting an upload cascades study records. Removing a folder never deletes uploads.

For rollback, stop new study and chat writes, drain in-flight requests and revert the matching client and API together. Preserve the additive data and indexes. Block document deletion and pending exam submissions on older releases until their cleanup and grading paths understand the new records. Restore a matching backup only when necessary.

## Verification

Use the existing backend unit, typecheck and disposable replica set/Redis integration commands in [PROCESSING.md](PROCESSING.md). Install both frontend and backend dependencies for the browser PDF fixture. Run frontend lint and production build with VITE_API_URL set. Serve the SPA on port 4173 with app.html fallback. Use Chromium with `npm run test:e2e -- --workers=1`. Optional SHOTS=1 writes test screenshots to /tmp. Browser data is synthetic and provider responses are mocked. Local HTTP integration uses real Express, JWT, MongoDB, Redis and GridFS. Before release test actual Groq streaming, answer fidelity, language quality, hosted limits, representative historical data, long-running workers and screen readers.

## Browser evidence

These Chromium captures use controlled test data. The sample document contains two short text pages.

[Desktop reader](screens/desk1440.webp) · [Mobile workspace](screens/desk390.webp) · [Light theme](screens/light.webp) · [Library](screens/library.webp) · [Topic performance and schedule](screens/dashboard.webp) · [Mobile learning](screens/studyMobile.webp) · [Card review](screens/review.webp) · [Exam setup](screens/exam.webp)
