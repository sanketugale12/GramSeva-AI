import os
import secrets
from datetime import datetime, timezone
from typing import Optional
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token, get_current_user, hash_password, require_roles, verify_password
from app.database.session import Base, engine, get_db
from app.models.models import (
    AiUsageLog,
    Announcement,
    Application,
    ApplicationCategory,
    ApplicationDocument,
    ApplicationStatusHistory,
    CitizenProfile,
    FaqKnowledge,
    Grievance,
    Notification,
    User,
)
from app.schemas.schemas import (
    AiChatRequest,
    AiDraftRequest,
    AnnouncementCreate,
    ApplicationStatusUpdate,
    GrievanceCreate,
    LoginRequest,
    RegisterRequest,
)
from app.ai.ollama_client import OllamaService
from app.mcp.server import GramSevaMCPServer
from app.services.n8n_service import send_n8n_notification

settings = get_settings()
app = FastAPI(title="GramSeva AI API", version="1.0.0", description="Smart Gram Panchayat Service Management System")

origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = os.path.abspath("/tmp/uploads" if os.environ.get("VERCEL") else "./uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
ALLOWED_MIME = {"application/pdf", "image/png", "image/jpeg", "text/plain"}


@app.on_event("startup")
def on_startup():
    if os.environ.get("VERCEL") and not os.environ.get("DATABASE_URL"):
        return
    Base.metadata.create_all(bind=engine)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME, "ollama_model": settings.OLLAMA_MODEL}


@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower(),
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        role="citizen",
        preferred_language=payload.preferred_language,
    )
    db.add(user)
    db.flush()
    db.add(
        CitizenProfile(
            user_id=user.id,
            village_name=payload.village_name,
            ward_number=payload.ward_number,
            address=payload.address,
        )
    )
    db.commit()
    db.refresh(user)
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": {"id": user.id, "email": user.email, "role": user.role, "full_name": user.full_name}}


@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": {"id": user.id, "email": user.email, "role": user.role, "full_name": user.full_name}}


@app.get("/api/auth/me")
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(CitizenProfile).filter(CitizenProfile.user_id == current_user.id).first()
    return {
        "user": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "email": current_user.email,
            "phone": current_user.phone,
            "role": current_user.role,
            "preferred_language": current_user.preferred_language,
        },
        "profile": profile,
    }


@app.post("/api/applications", status_code=status.HTTP_201_CREATED)
async def create_application(
    category_id: int = Form(...),
    applicant_name: str = Form(...),
    applicant_phone: str = Form(""),
    ward_number: str = Form("Ward 1"),
    subject: str = Form(...),
    description: str = Form(...),
    attachment: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cat = db.query(ApplicationCategory).filter(ApplicationCategory.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Application category not found")

    seq = db.query(Application).count() + 1
    tracking_id = f"GS-{datetime.now(timezone.utc).year}-{seq:04d}"
    app_row = Application(
        tracking_id=tracking_id,
        citizen_id=current_user.id,
        category_id=category_id,
        applicant_name=applicant_name.strip(),
        applicant_phone=applicant_phone.strip(),
        ward_number=ward_number.strip(),
        subject=subject.strip(),
        description=description.strip(),
        status="Submitted",
    )
    db.add(app_row)
    db.flush()
    db.add(
        ApplicationStatusHistory(
            application_id=app_row.id,
            old_status=None,
            new_status="Submitted",
            remarks="Digital application submitted.",
            changed_by=current_user.id,
        )
    )

    if attachment:
        if attachment.content_type not in ALLOWED_MIME:
            raise HTTPException(status_code=400, detail="Unsupported file type")
        content = await attachment.read()
        if len(content) > settings.MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=400, detail="File exceeds 5MB limit")
        stored_name = f"{secrets.token_hex(8)}_{os.path.basename(attachment.filename or 'doc')}"
        dest_path = os.path.abspath(os.path.join(UPLOAD_DIR, stored_name))
        if not dest_path.startswith(UPLOAD_DIR + os.sep):
            raise HTTPException(status_code=400, detail="Invalid filename")
        with open(dest_path, "wb") as f:
            f.write(content)
        db.add(
            ApplicationDocument(
                application_id=app_row.id,
                original_filename=attachment.filename or "document",
                stored_filename=stored_name,
                mime_type=attachment.content_type,
                file_size_bytes=len(content),
            )
        )

    db.commit()
    db.refresh(app_row)
    return {"application": app_row}


@app.get("/api/applications")
def list_applications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(Application)
    if current_user.role == "citizen":
        query = query.filter(Application.citizen_id == current_user.id)
    return {"applications": query.order_by(Application.id.desc()).all()}


@app.get("/api/applications/{app_id}")
def get_application(app_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    app_row = db.query(Application).filter(Application.id == app_id).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found")
    if current_user.role == "citizen" and app_row.citizen_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return {"application": app_row, "history": app_row.history}


@app.patch("/api/applications/{app_id}/status")
async def update_application_status(
    app_id: int,
    payload: ApplicationStatusUpdate,
    staff_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    app_row = db.query(Application).filter(Application.id == app_id).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found")
    old_status = app_row.status
    app_row.status = payload.status
    app_row.staff_remarks = payload.remarks
    app_row.reviewed_by = staff_user.id
    db.add(
        ApplicationStatusHistory(
            application_id=app_row.id,
            old_status=old_status,
            new_status=payload.status,
            remarks=payload.remarks,
            changed_by=staff_user.id,
        )
    )
    db.add(
        Notification(
            user_id=app_row.citizen_id,
            title=f"Status Updated ({app_row.tracking_id}): {payload.status}",
            message=payload.remarks or f"Status updated to {payload.status}.",
            related_tracking_id=app_row.tracking_id,
        )
    )
    db.commit()
    n8n_res = await send_n8n_notification(
        "application.status_changed",
        {"tracking_id": app_row.tracking_id, "old_status": old_status, "new_status": payload.status},
    )
    return {"application": app_row, "automation": n8n_res}


@app.post("/api/announcements", status_code=status.HTTP_201_CREATED)
def create_announcement(
    payload: AnnouncementCreate,
    staff_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    ann = Announcement(
        title=payload.title,
        content=payload.content,
        category=payload.category,
        priority=payload.priority,
        created_by=staff_user.id,
    )
    db.add(ann)
    db.commit()
    db.refresh(ann)
    return {"announcement": ann}


@app.get("/api/announcements")
def list_announcements(db: Session = Depends(get_db)):
    rows = db.query(Announcement).filter(Announcement.is_active.is_(True)).order_by(Announcement.published_at.desc()).all()
    return {"announcements": rows}


@app.put("/api/announcements/{ann_id}")
def update_announcement(
    ann_id: int,
    payload: AnnouncementCreate,
    _staff: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    ann = db.query(Announcement).filter(Announcement.id == ann_id).first()
    if not ann:
        raise HTTPException(status_code=404, detail="Announcement not found")
    ann.title = payload.title
    ann.content = payload.content
    ann.category = payload.category
    ann.priority = payload.priority
    db.commit()
    return {"announcement": ann}


@app.delete("/api/announcements/{ann_id}")
def delete_announcement(
    ann_id: int,
    _staff: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    ann = db.query(Announcement).filter(Announcement.id == ann_id).first()
    if not ann:
        raise HTTPException(status_code=404, detail="Announcement not found")
    db.delete(ann)
    db.commit()
    return {"deleted": True}


@app.get("/api/tracking/{tracking_id}")
def track_application(tracking_id: str, db: Session = Depends(get_db)):
    app_row = db.query(Application).filter(Application.tracking_id == tracking_id.upper()).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Tracking ID not found")
    return {
        "application": {
            "tracking_id": app_row.tracking_id,
            "ward_number": app_row.ward_number,
            "subject": app_row.subject,
            "status": app_row.status,
            "staff_remarks": app_row.staff_remarks,
            "submitted_at": app_row.submitted_at,
        },
        "history": app_row.history,
    }


@app.post("/api/grievances", status_code=status.HTTP_201_CREATED)
def create_grievance(payload: GrievanceCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    seq = db.query(Grievance).count() + 1
    ticket_id = f"GRV-{datetime.now(timezone.utc).year}-{seq:03d}"
    grv = Grievance(
        ticket_id=ticket_id,
        citizen_id=current_user.id,
        category=payload.category,
        subject=payload.subject,
        description=payload.description,
        ward_number=payload.ward_number,
    )
    db.add(grv)
    db.commit()
    db.refresh(grv)
    return {"grievance": grv}


@app.get("/api/grievances")
def list_grievances(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(Grievance)
    if current_user.role == "citizen":
        query = query.filter(Grievance.citizen_id == current_user.id)
    return {"grievances": query.order_by(Grievance.id.desc()).all()}


@app.post("/api/ai/chat")
async def ai_chat(payload: AiChatRequest, db: Session = Depends(get_db)):
    docs = db.query(FaqKnowledge).filter(FaqKnowledge.is_active.is_(True)).all()
    q_words = set(payload.question.lower().split())
    scored = sorted(
        docs,
        key=lambda d: sum(1 for w in q_words if w in f"{d.title} {d.content}".lower()) + (1 if d.language == payload.language else 0),
        reverse=True,
    )[:3]
    context = "\n\n".join(f"[{d.title} | {d.source_document}]\n{d.content}" for d in scored)
    ollama = OllamaService()
    system_prompt = (
        f"You are GramSeva AI. Answer ONLY from the context in {payload.language}. "
        "Do not invent rules, fees, or deadlines. Direct unknown questions to the Gram Panchayat office."
    )
    res = await ollama.chat(system_prompt, f"Context:\n{context}\n\nQuestion: {payload.question}")
    answer = res["content"] if res.get("ok") and res.get("content") else (
        scored[0].content if scored else "Please contact the Gram Panchayat office for verified guidance."
    )
    db.add(
        AiUsageLog(
            ai_tool="Ollama + RAG" if res.get("ok") else "Grounded RAG Fallback",
            model_name=res.get("model", settings.OLLAMA_MODEL),
            task_performed=f"Chat ({payload.language})",
            prompt_summary=payload.question[:280],
            response_summary=answer[:380],
            sources_used="; ".join(d.title for d in scored),
            latency_ms=res.get("latency_ms", 0),
            status="success" if res.get("ok") else "fallback",
        )
    )
    db.commit()
    return {
        "answer": answer,
        "sources": [{"title": d.title, "source_document": d.source_document} for d in scored],
        "provider": "ollama" if res.get("ok") else "rag-fallback",
        "model": res.get("model"),
    }


@app.post("/api/ai/generate-application")
async def ai_generate_application(payload: AiDraftRequest):
    ollama = OllamaService()
    prompt = (
        f"Write a formal Gram Panchayat application in {payload.language} for {payload.application_type}.\n"
        f"Applicant: {payload.applicant_name}, Village: {payload.village_name}, Ward: {payload.ward_number}.\n"
        f"Details: {payload.details}"
    )
    res = await ollama.chat("You draft formal civic application letters accurately.", prompt)
    if res.get("ok") and res.get("content"):
        return {"draft": res["content"], "provider": "ollama", "model": res["model"]}
    return {
        "draft": (
            f"To,\nThe Sarpanch / Gramsevak,\n{payload.village_name}\n\n"
            f"Subject: {payload.application_type}\n\n"
            f"Respected Sir/Madam,\nI, {payload.applicant_name} ({payload.ward_number}), "
            f"request consideration for the following:\n{payload.details}\n\n"
            f"Yours faithfully,\n{payload.applicant_name}"
        ),
        "provider": "template-fallback",
        "model": settings.OLLAMA_MODEL,
    }


@app.post("/api/mcp/call")
def mcp_call(body: dict, db: Session = Depends(get_db)):
    tool = str(body.get("tool", ""))
    args = body.get("arguments", {}) or {}
    res = GramSevaMCPServer.invoke(tool, args, db)
    if not res.get("ok"):
        raise HTTPException(status_code=400, detail=res.get("error"))
    return res
