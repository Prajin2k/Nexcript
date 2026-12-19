# Nexcript V2 checkpoint

Branch `feature/nexcript-v2-phase-0-1` from `main` at `b139d4ff870be72a4be39b3dc41133ef541a51bb` (last commit before stabilization).

Baseline passed 42 backend tests, lint, production build and six Playwright tests on a local SPA server with VITE_API_URL set. Browser tests use intercepted APIs.

Phase 0 updated auth, rate limits, provider queue and deadlines, extraction metadata, summary warnings and quiz attempts. Backend passed 50 tests. Frontend lint, production build and six Playwright tests passed. No migration needed for these additive fields. Legacy scores are unverified. Live provider and production data were not used.

Next implement modular validation, paginated APIs, message storage, tracing, session controls, migration tests and documentation. Check git log before resuming.

## Phase 1 checkpoint

The GitHub Phase 0 commit is `79261bf4f07d3d183e1a2e176626a91f362d6bfc`. The local staging commit d0b1d82 and GitHub commit have the same tree. See git log for the commit containing this checkpoint.

Completed the account and summary service extraction, Zod middleware, metadata and content routes, paginated collections, transactional conversation storage, retry handling, private quiz attempts, session revocation, request tracing, shared TypeScript contracts and versioned migration. Updated the React file, chat, quiz, summary and session flows.

Verified on Node 24 with clean installs. Backend passed 52 tests and type checking. MongoDB 7 replica set integration passed with one legacy thread detected, one copied and zero copied on rerun. Startup returned ready and the OCR fixture returned HELLO WORLD. Frontend passed lint, production build and seven Playwright tests. Both npm audits reported zero vulnerabilities. No hosted deployment, provider request or production migration was performed.

Next review [release order and recovery](V2.md). Rehearse on representative staging data, including unusually large threads, before migration approval. Confirm live provider responses and hosting timeouts. Deploy the matching quiz client with the API. No later roadmap work started.

## Phase 2 checkpoint

Continued feature/nexcript-v2-phase-0-1 at 575e8a3999bea31dca5e3bdeb3f821e82c28f74a. Baseline rerun passed 52 unit/API tests, one isolated integration, seven browser tests, tsc, lint, build and audits. Added BullMQ, bounded MongoDB work slots with reconciliation, separate worker, streamed SHA-256, page offsets, temporary raster OCR, thumbnails and status controls.

Tested local Redis 7.4.7, MongoDB 7.0.24 replica set, GridFS and real Tesseract. Two integration cases passed including a mixed native/scan fixture and a 100-page PDF. BullMQ 6 cleared the dependency audit finding. Worker requires Redis and shared storage. Existing uploads have no automatic digest backfill. No production operations. Remaining checks include hosted resource limits and abrupt process termination. Next implement retrieval and evidence tracking.

## Phase 3 checkpoint

Branch feature/nexcript-v2-phase-0-1 continued from 575e8a3999bea31dca5e3bdeb3f821e82c28f74a. Worker commit 17106f5b0cf17d166162415ba4889aa1d3d432b7. Latest implementation commit d85539c2fbe81fd7b17a4d4121df11c9a00d2c06. See Git history for the documentation checkpoint.

Added backend/rag, Chunk, embedding-runtime, migration, evaluation, chat and assessment evidence, worker summaries and frontend progress and citation navigation. Final local results were 57 backend passes, two real database integrations, nine mocked browser passes, successful typecheck, lint, build, prerender and clean audits. Local migration dry run queued zero, repeated index creation passed and eligible legacy content indexed. See [operations and benchmark](PROCESSING.md).

Next review staging resource budgets, crash recovery, representative legacy migration, real Groq output and timeouts, PDF page navigation and any optional remote adapter or Atlas setup. Redis and a persistent worker are required. No hosted resources changed. Hold release and later roadmap work for approval.

## Phase 4 checkpoint

Continued feature/nexcript-v2-phase-0-1 from 8cb58fba7d19d63e0bb4f616dbad2ec362743509. Baseline 57 backend, two integrations and nine browser passes. Added workspace routes, streaming chat, named threads, folder library, query cache and lazy PDF reader. Backend tests and both isolated integrations passed including simulated streaming and incomplete response rejection. Chromium verified PDF citation navigation and responsive widths 360, 390, 768, 1024 and 1440. Fixed mobile library wrapping after screenshot review. Lint, build and typecheck passed. Hosted streaming and live provider tests remain pending. Next add learning features and the additive index migration.

## Phase 5 checkpoint

Branch feature/nexcript-v2-phase-0-1. Started this pair of changes at 8cb58fba7d19d63e0bb4f616dbad2ec362743509. Workspace implementation 841f87c883a0a1374a60e0905fa15e968639ba03. Latest verified implementation 6f1c003fae3d4912c601752cdbe280aa603d1f07. The following documentation commit contains this checkpoint.

Added Study models, QuizResult snapshots and draft revisions, learning routes, scheduling and topic services, exam feedback, multilingual preferences, Learning page, API and browser regressions. Reviewed library, split and mobile reader, light theme, dashboard, schedule, topic metrics, review and exam captures. Fixed topic projection, optimistic radio selection, mobile title wrapping and cancellation draft recovery.

Node 24.24.0 passed 60 backend tests, two isolated MongoDB/Redis integrations, type checking, frontend lint, build and 13 Chromium tests. All three audits returned zero findings. The study migration dry run detected one original conversation. Two index applications succeeded in isolation. Local single-document HTTP observations were 12 ms / 540 JSON bytes for library and 45 ms / 1,505 bytes for dashboard. First simulated provider content took 38 ms. Browser navigation to first PDF canvas took 1,693 ms in the final run. No production capacity inference.

Next rehearse migrate-study-v1.js after earlier migrations on staging. Review the limits in WORKSPACE.md before release. Live model response accuracy, streaming through hosted proxies, Tamil and Tanglish fidelity, Atlas, hosted worker recovery, accessibility with assistive technology and production migration remain outstanding. No production operations or later roadmap work.

## 20 December 2026 • Research and release review

Branch feature/nexcript-v2-phase-0-1 started at 2795cb530746bb49393aa236564fd8d409b852dc. Implementation checkpoints on GitHub are 17bcd3f (research), c50729d (retrieval and bundle), 40e1d57 (learning and limits), b29dd98 (CI), ccc2b81 (keyboard access) and a38cab6 (labels and indexed research). The documentation head follows those commits. Use the pull request head for resumption.

Research tools, routes, persistence, citation checks, protected UI, study drafts, learning decisions, calendar history, quiz formats, reader text ranges, scoped query loading, production configuration checks, migration indexes and isolated CI are described in the [release review](RELEASE.md). The issue register records outstanding P0, P1 and P2 work and verification scope. The earlier checkpoint history above remains unchanged.

Baseline 60 backend, two integration and 13 browser tests. Latest local runs passed 67 backend, two integration and 14 browser tests plus typecheck, lint, build, three audits, evaluation, sampled axe checks and a separate database restore and real-API browser rehearsal. GitHub Actions run 50527228917 passed on b29dd98. Check the current PR for the final run. Provider responses were simulated. The local database is disposable. No production release, migration, merge, new service or credential change.

Next action requires staging access, approved live provider budget, isolated secrets, streaming proxy, hosted persistent queue, worker, Atlas vector index and a tested hosted rollback. RELEASE BLOCKED pending the release gates and separate production authorization.
