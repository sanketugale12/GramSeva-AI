import re
from typing import Any, Dict
from sqlalchemy.orm import Session

from app.models.models import Announcement, Application, ApplicationCategory, ApplicationStatusHistory, FaqKnowledge


TRACKING_PATTERN = re.compile(r"^GS-\d{4}-\d{3,6}$")


class GramSevaMCPServer:
    """Controlled Model Context Protocol (MCP) tool dispatcher."""

    TOOLS = [
        "get_application_status",
        "get_announcements",
        "get_service_information",
    ]

    @staticmethod
    def invoke(tool_name: str, arguments: Dict[str, Any], db: Session, caller_role: str = "anonymous") -> Dict[str, Any]:
        if tool_name not in GramSevaMCPServer.TOOLS:
            return {"ok": False, "error": f"Unauthorized or unknown tool: {tool_name}"}

        if tool_name == "get_application_status":
            tracking_id = str(arguments.get("tracking_id", "")).strip().upper()
            if not TRACKING_PATTERN.match(tracking_id):
                return {"ok": False, "error": "Invalid tracking_id format (expected GS-YYYY-NNNN)."}
            app = db.query(Application).filter(Application.tracking_id == tracking_id).first()
            if not app:
                return {"ok": False, "error": f"Application {tracking_id} not found."}
            history = (
                db.query(ApplicationStatusHistory)
                .filter(ApplicationStatusHistory.application_id == app.id)
                .order_by(ApplicationStatusHistory.id.asc())
                .all()
            )
            return {
                "ok": True,
                "result": {
                    "tracking_id": app.tracking_id,
                    "ward_number": app.ward_number,
                    "subject": app.subject,
                    "status": app.status,
                    "staff_remarks": app.staff_remarks,
                    "access_scope": caller_role,
                    "timeline": [
                        {
                            "old_status": h.old_status,
                            "new_status": h.new_status,
                            "remarks": h.remarks,
                            "changed_at": h.changed_at.isoformat(),
                        }
                        for h in history
                    ],
                },
            }

        if tool_name == "get_announcements":
            limit = min(20, max(1, int(arguments.get("limit", 5))))
            category = str(arguments.get("category", "")).strip()
            query = db.query(Announcement).filter(Announcement.is_active.is_(True))
            if category:
                query = query.filter(Announcement.category == category)
            rows = query.order_by(Announcement.published_at.desc()).limit(limit).all()
            return {
                "ok": True,
                "result": [
                    {
                        "id": a.id,
                        "title": a.title,
                        "category": a.category,
                        "priority": a.priority,
                        "content": a.content,
                    }
                    for a in rows
                ],
            }

        if tool_name == "get_service_information":
            q = str(arguments.get("query", "")).strip().lower()
            if len(q) < 2:
                return {"ok": False, "error": "Query must be at least 2 characters."}
            docs = db.query(FaqKnowledge).filter(FaqKnowledge.is_active.is_(True)).all()
            matches = [
                {"title": d.title, "source_document": d.source_document, "content": d.content}
                for d in docs
                if q in d.title.lower() or q in d.content.lower() or q in d.category.lower()
            ][:4]
            cats = db.query(ApplicationCategory).filter(ApplicationCategory.is_active.is_(True)).all()
            return {
                "ok": True,
                "result": {
                    "knowledge_matches": matches,
                    "categories": [
                        {
                            "name_en": c.name_en,
                            "required_documents": c.required_documents,
                            "processing_days": c.processing_days,
                        }
                        for c in cats
                    ],
                },
            }

        return {"ok": False, "error": "Unhandled tool call"}
