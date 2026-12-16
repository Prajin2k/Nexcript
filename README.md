# Nexcript — AI Research and Document Intelligence Assistant

> **Beyond reading. Into understanding.**

A full-stack document intelligence and study platform built with React, Vite, Express 5, MongoDB (Atlas + GridFS), `pdfjs-dist`, `tesseract.js` OCR, and Groq (`openai/gpt-oss-120b`).

![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-blue)
![Node.js](https://img.shields.io/badge/Backend-Node.js%2022%20%2B%20Express%205-success)
![MongoDB](https://img.shields.io/badge/Database-MongoDB%20Atlas%20%2B%20GridFS-green)
![Groq](https://img.shields.io/badge/AI-Groq%20LLM-orange)

---

## Overview

Nexcript simplifies research and study workflows. Authenticated users can upload PDFs or images, extract text via PDF.js or Tesseract OCR, generate cached AI summaries (with multi-language translation and PDF export), create difficulty-tuned MCQ quizzes, study with AI flashcards, and chat directly with their uploaded documents.

---

## Features

- **Authentication & Privacy:** JWT (`HS256`, 7-day expiry), bcrypt password hashing, server-enforced default role, strict per-user document ownership isolation, and private authenticated Blob previews/downloads (no public `/uploads` exposure).
- **Document Processing:** PDF, PNG, JPG, and JPEG uploads (up to 10MB) with magic-byte signature verification, `pdfjs-dist` text extraction, `tesseract.js` OCR, and persistent MongoDB GridFS streaming storage.
- **AI Summarization & Translation:** Chunked, cached summarization with bounded deadlines, multi-language translation, and client-side PDF export (`jsPDF`).
- **Interactive Quizzes & Flashcards:** 5-question MCQs supporting `easy`, `moderate`, and `hard` difficulty levels with saved scores, plus cached 10-card flashcard decks.
- **Document-Grounded AI Chat:** Resume-reviewer and research assistant modes, Web Speech API voice input, and atomic chat history persistence.

---

## Technology Stack

- **Frontend:** React 19, Vite 8, React Router 7, Bootstrap 5, Axios, `react-markdown`, `jspdf`, `react-toastify`, `react-icons`
- **Backend:** Node.js 22 (`>=22.0.0`), Express 5, Mongoose 9, MongoDB GridFS, Helmet, `express-rate-limit`, Multer 2, `bcryptjs`, `jsonwebtoken`
- **AI & Document Processing:** Groq OpenAI-compatible API (`openai/gpt-oss-120b`), `pdfjs-dist`, `tesseract.js`

---

## Architecture & Project Structure

```text
User Upload (PDF / PNG / JPG / JPEG, <= 10MB)
      │
      ▼
Magic-Byte Validation + Extraction (PDF.js / Tesseract OCR)
      │
      ▼
MongoDB GridFS (Private Streaming Storage) + MongoDB Atlas Metadata
      │
      ├──► Authenticated Preview / Download (Blob URLs)
      └──► Groq AI (Summary, Translation, Quiz, Flashcards, Chat)
```

```text
AI-Research-Assistant/
├── backend/
│   ├── config/          # Env validation, MongoDB & Groq client config
│   ├── controllers/     # Auth, upload, history, AI, quiz, flashcard, chat
│   ├── middleware/      # JWT protect, error handler, Multer upload
│   ├── models/          # User, Upload, Chat, QuizResult
│   ├── routes/          # Express API routes
│   ├── scripts/         # GridFS migration, duplicate-chat & unique-index checks
│   ├── services/        # GridFS storage, AI, PDF, OCR, chunking
│   ├── tests/           # Security & API automated tests
│   ├── utils/           # Authz, safePath, fileValidation, aiHelpers, concurrency
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/             # Pages, components, routes (lazy-loaded), API client
│   ├── .env.example
│   ├── package.json
│   └── vercel.json      # SPA routing rewrite
├── .gitignore
├── README.md
└── render.yaml          # Render backend blueprint
```

---

## Security & Document Privacy

- All document, AI, chat, quiz, flashcard, and note endpoints require a valid `Bearer` JWT and enforce document ownership (`400` malformed ID, `404` nonexistent or unauthorized).
- Files are validated by extension and magic bytes (`%PDF-`, PNG, JPEG) plus image dimension/pixel limits (`MAX_IMAGE_PIXELS=25000000`) and bounded OCR concurrency (`OCR_CONCURRENCY=1`).
- Helmet security headers, strict production CORS (`FRONTEND_URL`), JSON body limits (`2mb`), and tiered rate limiters (global, auth, AI, upload) are enabled.

---

## Local Development

### Prerequisites

- Node.js `>=22.0.0` and npm
- MongoDB Atlas connection string (`MONGO_URI`)
- Groq API key (`GROQ_API_KEY`)

### 1. Clone Repository

```bash
git clone https://github.com/Prajin2k/Ai_Research_Assistant.git
cd Ai_Research_Assistant
```

### 2. Backend Setup

```bash
cd backend
cp .env.example .env   # Fill in MONGO_URI, JWT_SECRET, GROQ_API_KEY
npm ci
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env   # Optional locally; DEV defaults to http://localhost:5000
npm ci
npm run dev
```

### Environment Variables (Placeholders Only)

**Backend (`backend/.env`):**

```env
PORT=5000
NODE_ENV=production
TRUST_PROXY=1
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority
JWT_SECRET=replace-with-strong-random-secret
GROQ_API_KEY=gsk_replace-with-your-groq-api-key
FRONTEND_URL=https://your-app.vercel.app
STORAGE_BACKEND=gridfs
OCR_CONCURRENCY=1
MAX_IMAGE_PIXELS=25000000
```

**Frontend (`frontend/.env`):**

```env
VITE_API_URL=https://your-backend.onrender.com
```

---

## Production Deployment

### MongoDB Atlas & GridFS

- Provision a MongoDB Atlas cluster and configure `MONGO_URI`.
- Check for duplicate chats and preview local-to-GridFS migration before running any write scripts:
  ```bash
  cd backend
  npm run db:check-duplicate-chats
  npm run migrate:gridfs:dry
  ```

### Backend (Render)

- **Root Directory:** `backend` (or deploy via `render.yaml`)
- **Runtime:** Node.js 22
- **Build Command:** `npm ci`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health` (`GET /api/ready` checks database connectivity)
- **Required Env Vars:** `NODE_ENV=production`, `TRUST_PROXY=1`, `STORAGE_BACKEND=gridfs`, `OCR_CONCURRENCY=1`, `MAX_IMAGE_PIXELS=25000000`, `MONGO_URI`, `JWT_SECRET`, `GROQ_API_KEY`, `FRONTEND_URL`

### Frontend (Vercel)

- **Root Directory:** `frontend`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** Configured in `frontend/vercel.json`
- **Required Env Var:** `VITE_API_URL` (Render backend URL without trailing slash; `/api` is appended automatically)

---

## Testing & Verification Commands

```bash
# Backend unit & security tests (mocked DB/AI)
cd backend && npm test

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```

---

## Known Limitations

- **Scanned PDFs:** `pdfjs-dist` extracts selectable text only; image-only scanned PDFs do not run automatic PDF-to-image OCR.
- **Pending Verification:** Automated Playwright browser E2E tests and 512MB Linux container OCR stress tests are pending execution in a Linux/browser environment.
- **Backend Dependency Advisory:** `pdfjs-dist` (`5.7.284`) has an upstream viewer advisory (`GHSA-hq66-cqwq-w95j`); upgrading to `6.x` is a breaking major change.

---

## Author

**Prajin M** — Computer Science Engineering Student  
GitHub: https://github.com/Prajin2k
