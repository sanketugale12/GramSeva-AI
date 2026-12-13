# AI Integration Architecture — GramSeva AI

## 1. Primary Local LLM: Ollama
- All model names are configured strictly via environment variables (`OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `OLLAMA_EMBED_MODEL`)—never hardcoded in business logic.
- Both `server/ai.ts` and `backend/app/ai/ollama_client.py` connect to `${OLLAMA_BASE_URL}/api/chat` and `${OLLAMA_BASE_URL}/api/embeddings` with explicit timeouts and graceful fallback handling.

## 2. Retrieval-Augmented Generation (RAG)
- **FastAPI / Python Stack:** Uses `ChromaDB` persistent client (`backend/app/rag/chroma_rag.py`) with `pypdf` PDF extraction, overlapping 550-char text chunking, and Ollama embeddings.
- **Node/Express Runtime:** Stores chunked documents and optional Ollama embeddings in `faq_knowledge`, performing cosine similarity + multilingual lexical matching across English, Marathi, and Hindi entries.
- **Strict Grounding Rules:**
  1. Answers must rely exclusively on retrieved knowledge chunks.
  2. Never invent statutory fees, deadlines, or government eligibility rules.
  3. Always return source document citations (`title` + `source_document`).
  4. When information is unavailable, instruct the citizen to contact the Gram Panchayat office.
- **Offline Fallback Transparency:** When Ollama is not running in the host environment, the backend attempts Gemini (`GEMINI_API_KEY`) if configured, or deterministic grounded extractive synthesis from retrieved Knowledge Base chunks—clearly reporting the active provider in the API response.

## 3. Model Context Protocol (MCP) Server
- Implemented in `server/mcp.ts` (`/api/mcp/tools`, `/api/mcp/call`) and `backend/app/mcp/server.py`.
- Controlled tools:
  - `get_application_status(tracking_id)` — validates `GS-YYYY-NNNN` regex and redacts personal phone/email PII.
  - `get_announcements(category, limit)` — enforces bounded limit (1–20) and returns active notices.
  - `get_service_information(query, language)` — searches verified knowledge base and document checklists.

## 4. n8n Automation & OpenClaw Adapter
- **n8n:** `automation/n8n/gramseva_status_notification_workflow.json` receives `application.status_changed` and `announcement.published` webhooks from `N8N_WEBHOOK_URL` (with SSRF protection).
- **OpenClaw:** Documented adapter in `backend/app/ai/openclaw_adapter.py` and `getOpenClawStatus()` in `server/ai.ts`. When `OPENCLAW_GATEWAY_URL` is unset, the system honestly reports `Not configured` without fabricating execution.
