# Installation Guide — GramSeva AI

## Option A: Local Full-Stack Node.js + Vite + SQLite Runtime (Fastest)
**Prerequisites:** Node.js `>= 20` (tested on Node `v22.23.5`), npm.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env

# 3. Run automated integration tests
npm test

# 4. Start development server on port 3000
npm run dev
```
Open `http://localhost:3000`.

## Option B: Ollama Local LLM Setup (Recommended for Local AI Inference)
```bash
# Install Ollama from https://ollama.com/download, then pull models configured in .env:
ollama pull llama3.2
ollama pull nomic-embed-text
ollama serve
```
Ensure `.env` matches your pulled model names:
```env
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2
OLLAMA_EMBED_MODEL=nomic-embed-text
```

## Option C: Python FastAPI + PostgreSQL + Alembic Setup
**Prerequisites:** Python `3.11+`, PostgreSQL `16`.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Run Alembic migrations against DATABASE_URL
alembic upgrade head

# Run Pytest suite
pytest -v tests/test_api.py

# Start FastAPI server with Swagger UI at http://localhost:8000/docs
uvicorn app.main:app --reload --port 8000
```

## Option D: n8n Automation Setup (Optional)
1. Start n8n (`npx n8n` or via Docker Compose on port `5678`).
2. Import `automation/n8n/gramseva_status_notification_workflow.json`.
3. Activate the workflow and set `N8N_WEBHOOK_URL` in `.env`.
