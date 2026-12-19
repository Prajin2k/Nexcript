# Document worker and retrieval operations

## Start in an isolated environment

Use Node 24. Run `npm ci` in backend and frontend. Copy backend/.env.example into a private .env and set MONGO_URI for a replica set, JWT_SECRET, FRONTEND_URL, STORAGE_BACKEND=gridfs and GROQ_API_KEY for generation. Both processes need the same storage and configuration. Local files require a shared persistent path. Use disposable storage for tests.

1. Back up the database and files. Rehearse the [existing migration](V2.md) first. Follow the search migration below before accepting traffic.
2. Supply a dedicated Redis TCP endpoint with noeviction, persistence and restricted credentials. Use rediss outside localhost. A REST-only endpoint is insufficient. Set DOCUMENT_WORKER=1 on API and worker. See [BullMQ operations](https://docs.bullmq.io/guide/going-to-production).
3. For offline inference after installation, run `npm ci --ignore-scripts` in backend/embedding-runtime on both hosts and set EMBED_PROVIDER=local. Leave it empty to disable embeddings. VECTOR_SEARCH=local uses MongoDB storage without a hosted vector index.
4. From backend run `npm run worker` on a supervised long-running process with writable temporary disk, then `npm start` separately. Check `node scripts/queue-health.js`, worker count and an actual upload through completion. API readiness alone cannot confirm delivery. Start frontend with `npm run dev` and VITE_API_URL pointing to the API including /api.

A sleeping web service cannot guarantee processing. Budget separately for worker memory, CPU, Redis, MongoDB data and indexes, and generation quotas. No hosted plan has been load-tested. See [Render free service limits](https://render.com/docs/free).

## Lifecycle and recovery

Uploads are validated and hashed before processing. A partial unique owner/digest index handles duplicate races. MongoDB reserves a unique work slot (50 by default). A work key identifies the BullMQ job. The worker reconciles pending records every 15 seconds, including after lost Redis delivery. Three attempts use exponential backoff starting at two seconds. KEEP_DONE and KEEP_FAILED default to 50 each. Start with one worker thread of execution per process, one OCR task and JOB_MS=240000. Monitor queue age, failures, disk, memory and orphaned files after crashes.

A lease guards writes. Cancellation is cooperative. A deleted record cannot publish stale results. One work slot per document means another request such as summary generation may need to wait for indexing. Check the [API controls](API.md) before retrying. Investigate repeat failures before resubmitting.

The worker downloads to temporary disk. PDF.js inspects up to 150 pages and invokes English Tesseract for pages with fewer than 16 non-space characters. Rendering is bounded to four megapixels. Grayscale and contrast adjustments aid recognition. Page offsets, original numbering, extraction method, confidence where available and warnings distinguish partial extraction from complete text. The text cap is three million characters. A small JPEG is served separately after authorization. Sparse native pages may trigger unnecessary OCR. Handwriting, languages beyond English and poor scans need independent review.

## Search and generation

Split within pages near natural boundaries at 640 characters with 80 overlap. A legacy document without offsets retains unknown page numbers. Reuse hashes within the owner, file and model. Write a staged revision in batches and swap the active revision before retiring obsolete chunks. Deletion also removes chunks.

Local ONNX inference uses pinned [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) weights, attention-masked mean pooling and normalized 384-dimensional vectors. Split long inputs to fit the 256-token window. Use batches up to eight with one concurrent embedding call and bounded waiting. The optional http adapter sends text to EMBED_URL over HTTPS. Only configure an approved OpenAI-compatible 384-dimensional model with EMBED_MODEL and optional EMBED_KEY. This route is unverified and may incur charges.

Local exact cosine scans at most 2,000 chunks for one authorized document revision. For Atlas, create nexcript_vectors on chunks using [the definition](../backend/rag/vector-index.json), wait for queryable status and set VECTOR_SEARCH=atlas. Validate tenant filters and index freshness on staging first. Both search paths constrain owner, file, revision and model. Fuse term and vector ranks with reciprocal rank fusion, then apply optional deterministic relevance boosts and duplicate suppression. RETRIEVAL_K defaults to four, maximum eight. RERANK=0 disables boosts.

Short follow-ups can use two earlier questions. Evidence is untrusted. Suspicious instructions are filtered, generation has no action tools and claims require an exact quote of 8–400 characters from a supplied source. Numbered markers such as [1] refer to server-resolved citations. Exact matches establish provenance only. Check factual support manually. Missing evidence can produce abstention. Legacy bounded-context responses lack the same guarantee.

Quiz and flashcard generation samples up to six readable pages across the document and checks source excerpts for page-aware content. Worker summaries map up to 120 sections, reuse cached sections and reduce over up to four rounds. Inspect covered and skipped pages before relying on a summary. Retry partial results. Whole-document summaries do not rely on top-K retrieval.

## Migration and rollback

From backend, `node scripts/migrate-search-v1.js --dry-run` counts an eligible window without writes. With database approval use `node scripts/migrate-search-v1.js --apply` to create Upload and Chunk indexes. Upload adds processing, work, digest, thumbnail, indexing and summary metadata. The chunks collection indexes owner and file with revision/position, model/hash and revision/terms. Conversations and learning materials can carry source metadata.

With healthy workers and embeddings enabled, add `--enqueue` after `--apply` to schedule missing revisions (MIGRATION_LIMIT defaults to 10, maximum 50). Wait for completion between windows. Investigate failures before repeating. Use explicit reindex after model changes. No page or digest backfill is inferred from legacy flattened text. Recover original files for fresh extraction when required.

To roll back, pause uploads and generation, drain or cancel active work, stop workers, disable DOCUMENT_WORKER and clear EMBED_PROVIDER. Restore the previous matching API and frontend together. Retain additive data and indexes for investigation. Use the backup for a coordinated restore only if required.

## Reproduce verification

Run backend `npm test`, `npm run typecheck`, `npm run test:integration` and `npm run evaluate`. Integration requires disposable MongoDB rsTest on localhost port 27288 and dedicated Redis on port 16379 database 12. Never point tests at shared data. Run frontend lint and build via npm scripts. Serve dist on port 4173 with app.html fallback for private routes and run `npm run test:e2e` with Chromium. Browser API calls and integration generation are mocked. Run npm audit in all three package directories.

[Measured results](../backend/evaluation/results.json) cover 45 synthetic pages, ten positive and two unsupported questions. At 640 characters, 45 chunks took 2,080 ms to index and mean in-memory queries took 8.993 ms. Recall@3 was 1.0, padded precision@3 0.367 and MRR@3 0.95. Reranking showed no measured improvement. Both unsupported cases abstained. All 15 constructed quotes validated. The earlier window contained 40% of complete relevant pages, a coverage proxy only. This small English fixture excludes hosted latency and generated answer correctness.
