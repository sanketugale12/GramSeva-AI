import time
import httpx
from typing import List, Optional
from app.core.config import get_settings


class OllamaService:
    def __init__(self) -> None:
        self.settings = get_settings()

    async def get_embedding(self, text: str) -> Optional[List[float]]:
        url = f"{self.settings.OLLAMA_BASE_URL.rstrip('/')}/api/embeddings"
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.post(
                    url,
                    json={"model": self.settings.OLLAMA_EMBED_MODEL, "prompt": text},
                )
                resp.raise_for_status()
                return resp.json().get("embedding")
        except Exception:
            return None

    async def chat(self, system_prompt: str, user_prompt: str) -> dict:
        start = time.perf_counter()
        url = f"{self.settings.OLLAMA_BASE_URL.rstrip('/')}/api/chat"
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    url,
                    json={
                        "model": self.settings.OLLAMA_MODEL,
                        "stream": False,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                latency = int((time.perf_counter() - start) * 1000)
                return {
                    "ok": True,
                    "content": data.get("message", {}).get("content", "").strip(),
                    "model": self.settings.OLLAMA_MODEL,
                    "latency_ms": latency,
                }
        except Exception as exc:
            latency = int((time.perf_counter() - start) * 1000)
            return {
                "ok": False,
                "error": f"Ollama service unavailable: {exc}",
                "model": self.settings.OLLAMA_MODEL,
                "latency_ms": latency,
            }
