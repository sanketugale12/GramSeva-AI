import httpx
from typing import Any, Dict
from app.core.config import get_settings


async def send_n8n_notification(event: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    settings = get_settings()
    url = settings.N8N_WEBHOOK_URL.strip()
    if not url:
        return {"dispatched": False, "configured": False, "message": "N8N_WEBHOOK_URL not configured"}

    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.post(url, json={"event": event, "source": "gramseva-ai", "data": payload})
            return {"dispatched": resp.is_success, "configured": True, "status_code": resp.status_code}
    except Exception as exc:
        return {"dispatched": False, "configured": True, "message": str(exc)}
