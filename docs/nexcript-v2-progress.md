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
