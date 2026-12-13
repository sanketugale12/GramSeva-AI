# Deployment Guide — GramSeva AI

## 1. Production Build (Node + Vite Full-Stack)
```bash
npm run lint
npm run build
NODE_ENV=production npm start
```
The production server serves the compiled `dist/` bundle and `/api/*` endpoints on port `3000`.

## 2. Docker Compose Deployment (PostgreSQL + Ollama + n8n + FastAPI + Web)
```bash
cp .env.example .env
# Set strong POSTGRES_PASSWORD, ADMIN_PASSCODE, and JWT_SECRET_KEY in .env
docker compose up --build -d
```
Verify service health:
- Web Portal: `http://localhost:3000/api/health`
- FastAPI Backend & Swagger: `http://localhost:8000/docs`
- n8n Workflow Editor: `http://localhost:5678`

## 3. Database Migrations in Docker
```bash
docker compose exec backend alembic upgrade head
```

## 4. Production Security Checklist
- Set `DEMO_MODE=false` in production so `/api/auth/demo-session` is disabled.
- Set a strong `ADMIN_PASSCODE` or claim the first-run Admin password immediately upon deployment.
- Restrict `CORS_ORIGINS` to your exact production domain.
- Never commit `.env`, `data/*.db`, or `uploads/` to version control.
