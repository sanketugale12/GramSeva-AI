# GramSeva AI — Smart Gram Panchayat Digital Service Platform

**GramSeva AI** is an end-to-end e-governance web platform designed to digitize rural Gram Panchayat services for **Citizens**, **Gram Panchayat Staff**, and **Administrators / Sarpanch**. Citizens can submit service applications online, upload supporting documents, track requests by unique ID (`GS-2026-XXXX`), submit ward-level grievances (`GRV-2026-XXX`), read public announcements, and ask procedural questions or draft formal application letters in **Marathi, Hindi, and English**.

> **Important Civic Disclaimer:** Digital requests submitted through GramSeva AI initiate verification and review by Gram Panchayat staff. The platform does **not** automatically issue official government certificates or connect directly to external state revenue databases.

---

## Key Modules Implemented

1. **User Authentication & Profile Management:** Citizen registration, scrypt/bcrypt password hashing, HS256 JWT authentication, role-based access control (`citizen`, `staff`, `admin`), citizen profile management, and first-run Admin setup.
2. **Online Application Management:** 8 service categories (Birth, Death, Residence, Income certificates + Water Supply, Street Light, Road Repair, General Grievance), file attachments (up to 5MB PDF/PNG/JPG/TXT), tracking IDs, and staff review workflow.
3. **AI GramSeva Assistant (RAG + Letter Drafter):** Multilingual (Marathi, Hindi, English) service Q&A grounded strictly in verified Knowledge Base documents with source citations, plus an editable/downloadable formal application letter generator.
4. **Announcements & Notifications:** Category/priority public notices, in-app status-change notifications, and n8n webhook automation integration.
5. **Application Tracking & Grievance Management:** Public status lookup (`GS-YYYY-NNNN`) with chronological timeline (`application_status_history`) and ward grievance resolution queue.
6. **Staff & Admin Dashboards:** Live database KPIs, SVG category/status charts, CSV report export, user role management, Knowledge Base chunk indexing, AI usage audit logs, and controlled MCP tool runner.

---

## Project Structure

```text
gramseva-ai/
├── src/                        # Active React + TypeScript + Vite + Tailwind frontend
│   ├── components/             # TopNav, DashboardShell, StatusBadge, ProtectedRoute, ConfirmDialog
│   ├── context/                # AuthContext (in-memory JWT, RBAC, language state)
│   ├── i18n/                   # English, Marathi (मराठी), Hindi (हिन्दी) translations
│   ├── pages/                  # Landing, Login, Register, Track, AI Assistant, Citizen/Staff/Admin Dashboards
│   ├── services/               # Axios API client
│   └── types/                  # TypeScript domain interfaces
├── server.ts                   # Live Express API + Vite runtime server (port 3000)
├── server/                     # SQLite DB (11 tables), scrypt/JWT auth, Ollama+RAG, MCP, n8n dispatcher, tests
├── backend/                    # Python FastAPI + SQLAlchemy + Alembic + ChromaDB + Ollama + Pytest suite
├── automation/n8n/             # Importable n8n notification workflow JSON
├── docker/                     # Frontend & Backend Dockerfiles
├── .github/workflows/ci.yml    # GitHub Actions CI pipeline
├── docs/                       # PRD, Architecture, Schema, API, AI, Testing, Install, Deploy, User guides
├── docker-compose.yml          # PostgreSQL, Ollama, n8n, FastAPI, Web orchestration
└── .env.example                # Environment variable template (no secrets)
```

---

## Quick Start (Local Web + Node Runtime)

```bash
npm install
npm test        # Executes 11 automated integration tests against live Express + SQLite
npm run dev     # Starts GramSeva AI on http://localhost:3000
```

## Quick Start (Docker Compose with FastAPI + PostgreSQL + Ollama + n8n)

```bash
cp .env.example .env
docker compose up --build
```

See `docs/INSTALLATION_GUIDE.md` and `docs/USER_GUIDE.md` for full setup and demonstration instructions.
