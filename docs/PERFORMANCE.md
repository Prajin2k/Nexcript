# Nexcript Performance Engineering & Benchmarks

This document records the controlled performance benchmarks and engineering optimizations implemented in Phase 1 (`392f9ff`) and Phase 2 (`ba26788`).

> **Note:** All measurements below are **controlled Playwright + Chrome DevTools Protocol (CDP) benchmarks** against local `vite preview` and the deployed Vercel/Render endpoints—not real-user analytics (RUM).

---

## 1. Key Optimizations Implemented

### Phase 1 (`392f9ff`)
- **Per-User API Caching & Request Deduplication ([api.js](file:///d:/Project/Nexcript/frontend/src/services/api.js)):** Added `fetchHistory()` with a 30-second bounded cache (`MAX_CACHE_ENTRIES = 20`) scoped by `token:/history` and in-flight `GET` deduplication, automatically invalidated on mutations, `401`, and logout.
- **Lazy Authenticated Thumbnails ([FilesPage.jsx](file:///d:/Project/Nexcript/frontend/src/pages/FilesPage.jsx)):** Added `IntersectionObserver` (`rootMargin: "200px"`), `loading="lazy"`, `decoding="async"`, `AbortController` cancellation, and `URL.revokeObjectURL` cleanup.
- **Memoized Chat Markdown ([ChatPage.jsx](file:///d:/Project/Nexcript/frontend/src/pages/ChatPage.jsx)):** Extracted `React.memo(ChatMessageItem)` so typing in the chat input does not re-parse `<ReactMarkdown>` across all historical messages, and added `AbortController` on history fetch.
- **Deferred Search & Scroll Smoothness:** Used React 19 `useDeferredValue(search)` on `FilesPage` and removed `backgroundAttachment: "fixed"` in [Layout.jsx](file:///d:/Project/Nexcript/frontend/src/components/Layout.jsx) to eliminate full-viewport scroll repaints.
- **Lean Backend Queries:** Added `.lean()` to `getUploads` ([historyController.js](file:///d:/Project/Nexcript/backend/controllers/historyController.js)) and `.select("messages").lean()` to `getChatHistory` ([chatController.js](file:///d:/Project/Nexcript/backend/controllers/chatController.js)).

### Phase 2 (`ba26788`) — Regression Corrections
- **Decoupled Public Landing Bundle ([AppRoutes.jsx](file:///d:/Project/Nexcript/frontend/src/routes/AppRoutes.jsx), [App.jsx](file:///d:/Project/Nexcript/frontend/src/App.jsx)):** Lazy-loaded `Layout` so `/` no longer downloads `Layout`, `Navbar`, or `axios` (`59.84 kB`), and moved `DeferredToastContainer` (`react-toastify`, `34.01 kB` JS + `14.09 kB` CSS) into `Layout`, `Login`, and `Register`.
- **Purged Unused Bootstrap CSS ([vite.config.js](file:///d:/Project/Nexcript/frontend/vite.config.js)):** Configured `@fullhuman/postcss-purgecss` for production builds with a safelist protecting all `nx-*`, `sidebar-*`, `auth-*`, `Toastify*`, `data-theme`, and dynamic Bootstrap classes.
- **Eliminated `FilesPage` CLS ([FilesPage.jsx](file:///d:/Project/Nexcript/frontend/src/pages/FilesPage.jsx)):** Replaced `<BrandLoader />` with a 6-card skeleton grid matching the final `col-lg-4 col-md-6 mb-5` and `minHeight: "460px"` card dimensions.

---

## 2. Controlled 5-Run Median Benchmarks (Local `vite preview`)

Measured with Playwright + CDP (`HeapProfiler.collectGarbage` before heap reads, 5 iterations per route):

| Route / Metric | Phase 1 (`392f9ff`) Median | Phase 2 (`ba26788`) Median | Change |
| :--- | :--- | :--- | :--- |
| **Landing `/` Desktop JS** | `363.0 KB` | **`266.4 KB`** | **-26.6%** (`-12.3%` vs `303.8 KB` original baseline) |
| **Landing `/` CSS** | `248.2 KB` | **`122.6 KB`** | **-50.6%** (`19.25 KB` gzip) |
| **Landing `/` Desktop FCP / LCP** | `124 ms` / `152 ms` | **`108 ms` / `136 ms`** | TBT `0 ms`, CLS `0`, Heap `1.67 MB` |
| **Landing `/` Mobile (4× CPU)** | FCP `372 ms`, LCP `596 ms`, TBT `68 ms` | **FCP `332 ms`, LCP `556 ms`, TBT `71 ms`** | Heap `1.66 MB`, CLS `0` |
| **Login `/login` Desktop** | FCP `124 ms`, LCP `524 ms`, CSS `248.2 KB` | FCP `208 ms`, LCP `604 ms`, CSS **`136.3 KB`** | JS `363.3 KB`, CLS `0` |
| **Dashboard `/dashboard` Desktop** | FCP `124 ms`, LCP `500 ms`, CSS `248.2 KB` | FCP `156 ms`, LCP `524 ms`, CSS **`136.3 KB`** | JS `367.5 KB`, CLS `0.01` |
| **Files `/files` Desktop** | CLS `0.789` (single-run `0.889`), LCP `504 ms` | **CLS `0`**, LCP **`492 ms`**, CSS **`136.3 KB`** | **CLS eliminated (`0`)** |
| **Chat `/chat/:id` Desktop (30 msgs)** | FCP `132 ms`, LCP `164 ms`, Heap `2.99 MB` | FCP **`112 ms`**, LCP **`156 ms`**, Heap `3.01 MB` | TBT `0 ms`, CLS `0`, CSS **`136.3 KB`** |

### Chat Memory Stability (GC-Normalized)
Measured across opening `/chat/:id`, sending a message, and navigating `/dashboard` ↔ `/chat/:id` 3 times:
- Initial heap: `3.00 MB` → After send: `4.05 MB` → After 3 navigation cycles + GC: **`3.18 MB`** (stabilizes with no leak).

---

## 3. Production Observations & Infrastructure Notes
- **Vercel Deployment (`ba26788`):** Served `266.4 KB` JS and `122.6 KB` CSS with `CLS: 0`. An isolated `7.56 s` LCP measurement was observed from the test environment on `https://nexcript.vercel.app/` due to external network/edge latency (not caused by Render, as `/` does not call the backend).
- **Render Free-Tier Cold Starts:** Initial backend `/api/health` + `/api/ready` requests after inactivity measured **19.5 s – 29.6 s** while the Render container woke from sleep.
