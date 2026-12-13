"""OpenClaw AI Agent Orchestration Adapter.

Provides a clean integration boundary for OpenClaw when an OpenClaw runtime
gateway is configured via OPENCLAW_GATEWAY_URL.
"""
import httpx
from typing import Any, Dict
from app.core.config import get_settings


class OpenClawAdapter:
    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def is_configured(self) -> bool:
        return bool(self.settings.OPENCLAW_GATEWAY_URL.strip())

    async def run_service_workflow(self, query: str, language: str = "en") -> Dict[str, Any]:
        if not self.is_configured:
            return {
                "executed": False,
                "status": "unconfigured",
                "message": (
                    "OPENCLAW_GATEWAY_URL is not configured in this environment. "
                    "Set OPENCLAW_GATEWAY_URL in .env to enable OpenClaw agent orchestration."
                ),
            }

        endpoint = f"{self.settings.OPENCLAW_GATEWAY_URL.rstrip('/')}/api/v1/agents/run"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    endpoint,
                    json={
                        "agent": "gramseva-service-assistant",
                        "input": {"query": query, "language": language},
                        "allowed_tools": [
                            "get_application_status",
                            "get_announcements",
                            "get_service_information",
                        ],
                    },
                )
                resp.raise_for_status()
                return {"executed": True, "status": "ok", "result": resp.json()}
        except Exception as exc:
            return {
                "executed": False,
                "status": "error",
                "message": f"OpenClaw gateway unreachable: {exc}",
            }
