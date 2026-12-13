import io
from typing import List, Dict
import chromadb
from pypdf import PdfReader

from app.core.config import get_settings
from app.ai.ollama_client import OllamaService


def chunk_text(text: str, chunk_size: int = 550, overlap: int = 80) -> List[str]:
    clean = text.replace("\r\n", "\n").strip()
    if not clean:
        return []
    if len(clean) <= chunk_size:
        return [clean]
    chunks = []
    start = 0
    while start < len(clean):
        end = min(len(clean), start + chunk_size)
        chunks.append(clean[start:end].strip())
        if end >= len(clean):
            break
        start = max(0, end - overlap)
    return chunks


def extract_text_from_upload(filename: str, content_bytes: bytes) -> str:
    if filename.lower().endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content_bytes))
        return "\n".join(page.extract_text() or "" for page in reader.pages)
    return content_bytes.decode("utf-8", errors="ignore")


class ChromaRAGService:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.ollama = OllamaService()
        self.client = chromadb.PersistentClient(path=self.settings.CHROMA_PERSIST_DIR)
        self.collection = self.client.get_or_create_collection(name="gramseva_knowledge")

    async def index_document(
        self, doc_id_prefix: str, title: str, category: str, language: str, text: str, source_document: str
    ) -> int:
        chunks = chunk_text(text)
        for idx, chunk in enumerate(chunks):
            emb = await self.ollama.get_embedding(chunk)
            item_id = f"{doc_id_prefix}_chunk_{idx}"
            meta = {
                "title": title,
                "category": category,
                "language": language,
                "source_document": source_document,
            }
            if emb:
                self.collection.upsert(
                    ids=[item_id],
                    embeddings=[emb],
                    documents=[chunk],
                    metadatas=[meta],
                )
            else:
                self.collection.upsert(ids=[item_id], documents=[chunk], metadatas=[meta])
        return len(chunks)

    async def retrieve(self, query: str, language: str = "en", top_k: int = 4) -> List[Dict]:
        if self.collection.count() == 0:
            return []
        emb = await self.ollama.get_embedding(query)
        if emb:
            res = self.collection.query(query_embeddings=[emb], n_results=top_k)
        else:
            res = self.collection.query(query_texts=[query], n_results=top_k)

        docs = res.get("documents", [[]])[0]
        metas = res.get("metadatas", [[]])[0]
        return [
            {
                "content": d,
                "title": (m or {}).get("title", "Gram Panchayat Document"),
                "source_document": (m or {}).get("source_document", "Knowledge Base"),
                "category": (m or {}).get("category", "General"),
            }
            for d, m in zip(docs, metas)
        ]
