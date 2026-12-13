# AI Usage Log — GramSeva AI

This log documents (A) **Runtime Application AI Usage** recorded in the `ai_usage_logs` database table and (B) **AI Development Usage** during project engineering. No passwords, JWT tokens, or private citizen documents are ever stored in AI logs.

## A. Runtime Application AI Logging Schema
Every runtime call to `/api/ai/chat` and `/api/ai/generate-application` logs:
- `ai_tool`: Provider & pipeline used (`Ollama Local LLM + RAG`, `Gemini Fallback + RAG`, or `Grounded RAG Extractive Fallback`)
- `model_name`: Configured environment model (`OLLAMA_MODEL`)
- `task_performed`: e.g. `Multilingual Q&A (mr)` or `Draft Residence Certificate Request (en)`
- `prompt_summary` & `response_summary`: Sanitized non-PII text summaries
- `sources_used`: Knowledge base titles and filenames cited
- `latency_ms` & `status`

## B. AI Development Usage Log

| Date & Time | AI Tool Used | Task Performed | Prompt / Objective | AI-Generated Output Summary | Changes & Validation by Developer | Used In | Decision |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-07 02:18 | AI Coding Engine & Image Generator | Generate civic visual assets | Generate 3 documentary photographs for Gram Panchayat office, service desk, and village street | 3 JPEG visual assets saved in `src/assets/images/` | Verified crisp lighting, zero broken links, and responsive aspect ratios | `LandingPage.tsx` | Accepted |
| 2026-12-07 02:20 | AI Coding Engine | Database schema & Express API scaffolding | Design 11 normalized tables, scrypt/JWT auth, RAG retrieval, and MCP endpoints | Complete `server/db.ts`, `server/auth.ts`, `server/ai.ts`, `server/mcp.ts`, `server.ts` | Verified foreign keys, path confinement on uploads, SSRF checks on n8n URL, and executed 11 API tests | `server/` & `server.ts` | Modified & Accepted |
| 2026-12-07 02:22 | AI Coding Engine | FastAPI, Alembic, ChromaDB, Docker & CI/CD | Create parallel Python FastAPI + PostgreSQL + ChromaDB + Pytest + Docker Compose stack | Complete `backend/`, `docker/`, `docker-compose.yml`, `.github/workflows/ci.yml` | Verified Python syntax via `python3 -m py_compile` on all 12 modules | `backend/`, `docker/` | Accepted |
| 2026-12-07 02:24 | AI Coding Engine | Multilingual React UI & Dashboards | Build Landing, Auth, Tracker, AI Assistant, Citizen, Staff, and Admin dashboards | React + TypeScript + Tailwind components and pages | Audited TypeScript types (`tsc --noEmit`), Vite production build (`npm run build`), and UI interactions | `src/` | Modified & Accepted |
