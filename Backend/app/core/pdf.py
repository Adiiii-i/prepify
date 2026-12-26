import re
from typing import List
import fitz


def extract_pdf_text(pdf_path: str) -> str:
    """Extract plain text from all pages of a PDF using PyMuPDF."""
    with fitz.open(pdf_path) as doc:
        pages = [page.get_text("text") or "" for page in doc]
    return "\n\n".join(p.strip() for p in pages if p.strip())


def extract_pdf_bytes_snippet(pdf_bytes: bytes, limit: int = 2500) -> str:
    """Extract a normalized plain-text snippet directly from in-memory PDF bytes."""
    with fitz.open(stream=pdf_bytes, filetype="pdf") as doc:
        text = " ".join((page.get_text("text") or "").strip() for page in doc)
    return re.sub(r"\s+", " ", text).strip()[:limit]


def split_text_chunks(
    text: str,
    chunk_size: int = 1000,
    chunk_overlap: int = 100,
) -> List[str]:
    """Split text into overlapping chunks along sentence/whitespace boundaries."""
    cleaned = re.sub(r"\s+", " ", text or "").strip()
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks: List[str] = []
    start = 0
    step_floor = max(1, chunk_size - chunk_overlap)

    while start < len(cleaned):
        end = min(len(cleaned), start + chunk_size)
        if end < len(cleaned):
            # Prefer breaking at a sentence boundary or space within the second half of the window.
            min_break = start + chunk_size // 2
            split_at = max(
                cleaned.rfind(". ", min_break, end),
                cleaned.rfind("? ", min_break, end),
                cleaned.rfind("! ", min_break, end),
            )
            if split_at != -1:
                end = split_at + 1
            else:
                space_at = cleaned.rfind(" ", min_break, end)
                if space_at != -1:
                    end = space_at

        chunk = cleaned[start:end].strip()
        if chunk:
            chunks.append(chunk)

        if end >= len(cleaned):
            break
        start = max(start + step_floor, end - chunk_overlap)

    return chunks
