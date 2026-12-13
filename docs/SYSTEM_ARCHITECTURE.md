# System Architecture — GramSeva AI

## 1. High-Level Architecture

GramSeva AI separates presentation, API/business logic, relational persistence, vector knowledge retrieval, and external automation into clear, modular layers:

```mermaid
flowchart TB
    User[Citizen / Staff / Admin Browser] --> UI[React + TypeScript + Tailwind SPA]
    UI -->|HTTPS REST + Bearer JWT| API[Express API Server / FastAPI Backend]
    API --> Auth[JWT + scrypt/bcrypt RBAC]
    API --> DB[(Relational DB: SQLite Runtime / PostgreSQL + Alembic)]
    API --> RAG[RAG Retrieval Engine / ChromaDB]
    RAG --> Ollama[Ollama Local LLM & Embeddings]
    RAG -.->|Fallback when Ollama offline| Fallback[Gemini API / Extractive Grounded Fallback]
    API --> MCP[Controlled MCP Server Tools]
    API -->|Webhook Event| N8N[n8n Notification Workflow]
    API -.->|Optional Adapter| OpenClaw[OpenClaw Agent Gateway]
```

## 2. Runtime Environments
1. **Integrated Preview & Local Node Runtime (`server.ts` + `src/`):**
   - Runs on port `3000` with Express serving `/api/*` and Vite middleware serving the React SPA.
   - Uses Node.js built-in `node:sqlite` (`data/gramseva.db`) with strict foreign keys and all 11 relational tables so the entire full-stack application works out of the box with zero external database setup.
2. **Containerized Python + PostgreSQL Stack (`backend/` + `docker-compose.yml`):**
   - FastAPI REST API (`uvicorn`), SQLAlchemy ORM, Alembic migrations (`backend/alembic/`), PostgreSQL 16, ChromaDB persistent vector store, Ollama container, and n8n container.

## 3. Security & Trust Boundaries
- Passwords hashed server-side (`scrypt` in Node runtime, `bcrypt` in FastAPI).
- Stateless HS256 JWT tokens kept in React memory (`AuthContext`), preventing `localStorage` token theft.
- Strict ownership checks on citizen applications, documents, and notifications.
- File upload MIME allowlist (`pdf`, `png`, `jpg`, `txt`), 5MB size cap, and `path.resolve` directory confinement.
- SSRF host validation on outbound n8n webhook URLs.
