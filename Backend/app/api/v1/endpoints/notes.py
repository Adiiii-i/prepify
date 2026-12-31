from fastapi import APIRouter, Depends, HTTPException, File, UploadFile, Response, Body
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, asc
from chromadb.api.models.Collection import Collection
from pathlib import Path
from llama_index.readers.file.pymu_pdf import PyMuPDFReader
from llama_index.core.node_parser import SentenceSplitter
from sentence_transformers import SentenceTransformer
from typing import Annotated, List
import os
import shutil
import tempfile
import uuid

from app.config import settings
from app.database import async_session_maker
from app.models import User, PDFData, ChatSession, ChatMessage
from app.api.deps import get_db, get_current_user, get_chroma_collection
from app.schema import AI_chat_input
from app.schema.models import SessionCreate, SessionResponse, MessageResponse, NoteInfo
from app.llm import stream_chat
from .quiz import search_logic

router = APIRouter()

UPLOAD_DIRECTORY = "uploaded_pdfs"
os.makedirs(UPLOAD_DIRECTORY, exist_ok=True)

_embedding_model = None


def _get_embedding_model() -> SentenceTransformer:
    global _embedding_model
    if _embedding_model is None:
        _embedding_model = SentenceTransformer("all-MiniLM-L6-v2", device="cpu")
    return _embedding_model


def _safe_pdf_filename(raw_name: str | None) -> str:
    name = Path(raw_name or "document.pdf").name.strip()
    name = name.replace('"', "").replace("\n", "").replace("\r", "")
    return name or "document.pdf"


@router.post("/stream_chat", response_class=StreamingResponse)
async def ai_chat(
    Input_model: AI_chat_input,
    collection: Collection = Depends(get_chroma_collection),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    messages_dict = [msg.model_dump() for msg in Input_model.messages]
    query = f"{Input_model.context};{Input_model.messages[-1].content}"
    retrieved_docs = await search_logic(
        query, collection, filter_dict={"user_id": current_user.id}
    )

    return StreamingResponse(
        stream_chat(messages_dict, Input_model.context, retrieved_docs),
        media_type="text/plain",
    )


@router.post("/upload_notes")
async def upload_notes(
    file: Annotated[UploadFile, File(description="A PDF file to upload")],
    collection: Collection = Depends(get_chroma_collection),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    clean_name = _safe_pdf_filename(file.filename)
    if not clean_name.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    safe_disk_name = f"{uuid.uuid4()}_{clean_name}"
    file_path = Path(UPLOAD_DIRECTORY) / safe_disk_name

    try:
        file_bytes = await file.read()
        if not file_bytes:
            raise HTTPException(status_code=400, detail="Uploaded PDF is empty.")
        if len(file_bytes) > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds {settings.MAX_UPLOAD_MB}MB limit.",
            )

        with open(file_path, "wb") as buffer:
            buffer.write(file_bytes)

        chunks = await pdf_process(str(file_path))
        if not chunks:
            raise HTTPException(
                status_code=422,
                detail="No readable text could be extracted from this PDF.",
            )

        full_text_preview = " ".join(chunks)[:2000]
        doc_embedding = _get_embedding_model().encode(full_text_preview).tolist()

        new_doc = PDFData(
            pdf_blob=file_bytes,
            pdf_embedding=doc_embedding,
            user_id=current_user.id,
            filename=clean_name,
        )

        db.add(new_doc)
        await db.commit()
        await db.refresh(new_doc)

        ids = [str(uuid.uuid4()) for _ in chunks]
        metadatas = [
            {
                "source_file": clean_name,
                "pdf_id": new_doc.id,
                "user_id": current_user.id,
                "chunk_index": i,
            }
            for i in range(len(chunks))
        ]

        await collection.add(ids=ids, documents=chunks, metadatas=metadatas)

        return {
            "status": "success",
            "filename": clean_name,
            "doc_id": new_doc.id,
            "chunks_ingested": len(chunks),
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error uploading PDF: {e}")
        raise HTTPException(status_code=500, detail=f"Error processing PDF: {str(e)}")
    finally:
        if file_path.exists():
            os.remove(file_path)


async def pdf_process(pdf_path: str) -> List[str]:
    loader = PyMuPDFReader()
    documents = loader.load_data(file_path=pdf_path)
    text_splitter = SentenceSplitter(chunk_size=1000, chunk_overlap=100)

    text_chunks: List[str] = []
    for doc in documents:
        if doc.text and doc.text.strip():
            text_chunks.extend(text_splitter.split_text(doc.text))
    return text_chunks


# -------------------------
# 1. Session Management
# -------------------------

@router.post("/sessions", response_model=SessionResponse)
async def create_session(
    session_in: SessionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(PDFData).filter(
            PDFData.id == session_in.pdf_id, PDFData.user_id == current_user.id
        )
    )
    pdf = result.scalar_one_or_none()
    if not pdf:
        raise HTTPException(404, "PDF not found")

    new_session = ChatSession(
        id=str(uuid.uuid4()),
        name=session_in.name[:100],
        pdf_id=session_in.pdf_id,
        user_id=current_user.id,
    )
    db.add(new_session)
    await db.commit()
    await db.refresh(new_session)
    return new_session


@router.get("/sessions/{pdf_id}", response_model=List[SessionResponse])
async def get_sessions(
    pdf_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ChatSession)
        .where(ChatSession.pdf_id == pdf_id)
        .where(ChatSession.user_id == current_user.id)
        .order_by(desc(ChatSession.created_at))
    )
    return result.scalars().all()


@router.get("/history/{session_id}", response_model=List[MessageResponse])
async def get_history(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_res = await db.execute(
        select(ChatSession).where(
            ChatSession.id == session_id,
            ChatSession.user_id == current_user.id,
        )
    )
    if not session_res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Session not found")

    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(asc(ChatMessage.created_at))
    )
    return result.scalars().all()


# -------------------------
# 2. Chat with Memory
# -------------------------

@router.post("/chat/{session_id}")
async def chat_session(
    session_id: str,
    user_prompt: str,
    db: AsyncSession = Depends(get_db),
    collection: Collection = Depends(get_chroma_collection),
    current_user: User = Depends(get_current_user),
):
    if not user_prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt cannot be empty")

    session_res = await db.execute(
        select(ChatSession).where(
            ChatSession.id == session_id,
            ChatSession.user_id == current_user.id,
        )
    )
    session = session_res.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    await ensure_pdf_in_chroma(session.pdf_id, current_user.id, db, collection)

    user_msg = ChatMessage(session_id=session_id, role="user", content=user_prompt)
    db.add(user_msg)
    await db.commit()

    filter_dict = {"pdf_id": session.pdf_id}
    retrieved_context = await search_logic(user_prompt, collection, filter_dict)

    history_res = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(asc(ChatMessage.created_at))
    )
    history_msgs = history_res.scalars().all()
    messages_payload = [{"role": m.role, "content": m.content} for m in history_msgs]

    async def response_generator():
        full_response = ""
        async for chunk in stream_chat(messages_payload, "", retrieved_context):
            full_response += chunk
            yield chunk

        async with async_session_maker() as new_db_session:
            ai_msg = ChatMessage(
                session_id=session_id, role="assistant", content=full_response
            )
            new_db_session.add(ai_msg)
            await new_db_session.commit()

    return StreamingResponse(response_generator(), media_type="text/plain")


async def ensure_pdf_in_chroma(
    pdf_id: int, user_id: int, db: AsyncSession, collection: Collection
):
    existing = await collection.get(where={"pdf_id": pdf_id}, limit=1)
    if existing and len(existing["ids"]) > 0:
        return

    result = await db.execute(
        select(PDFData).where(PDFData.id == pdf_id, PDFData.user_id == user_id)
    )
    pdf_record = result.scalar_one_or_none()
    if not pdf_record:
        raise HTTPException(404, "PDF data not found in database")

    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp_file:
        tmp_file.write(pdf_record.pdf_blob)
        tmp_path = tmp_file.name

    try:
        chunks = await pdf_process(tmp_path)
        if not chunks:
            return

        ids = [str(uuid.uuid4()) for _ in chunks]
        metadatas = [
            {
                "source_file": pdf_record.filename,
                "pdf_id": pdf_id,
                "user_id": user_id,
                "chunk_index": i,
            }
            for i in range(len(chunks))
        ]
        await collection.add(ids=ids, documents=chunks, metadatas=metadatas)
    except Exception as e:
        raise HTTPException(500, f"Failed to restore PDF embeddings: {str(e)}")
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@router.get("/", response_model=List[NoteInfo])
@router.get("", response_model=List[NoteInfo], include_in_schema=False)
async def get_all_notes(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(PDFData.id, PDFData.filename, PDFData.created_at)
        .where(PDFData.user_id == current_user.id)
        .order_by(desc(PDFData.created_at))
    )
    return result.all()


@router.get("/{pdf_id}/content")
async def get_pdf_content(
    pdf_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(PDFData).where(
            PDFData.id == pdf_id, PDFData.user_id == current_user.id
        )
    )
    pdf = result.scalar_one_or_none()
    if not pdf:
        raise HTTPException(status_code=404, detail="Note not found")

    safe_name = _safe_pdf_filename(pdf.filename)
    return Response(
        content=pdf.pdf_blob,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{safe_name}"'},
    )


@router.delete("/{note_id}")
async def delete_note(
    note_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    collection: Collection = Depends(get_chroma_collection),
):
    result = await db.execute(
        select(PDFData).where(
            PDFData.id == note_id, PDFData.user_id == current_user.id
        )
    )
    note = result.scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    try:
        await collection.delete(where={"pdf_id": note_id})
    except Exception as e:
        print(f"Error deleting from Chroma: {e}")

    await db.delete(note)
    await db.commit()
    return {"status": "success", "message": "Note deleted"}


@router.put("/{note_id}")
async def rename_note(
    note_id: int,
    new_filename: str = Body(..., embed=True),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    clean_name = _safe_pdf_filename(new_filename)
    result = await db.execute(
        select(PDFData).where(
            PDFData.id == note_id, PDFData.user_id == current_user.id
        )
    )
    note = result.scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    note.filename = clean_name
    await db.commit()
    await db.refresh(note)
    return {
        "id": note.id,
        "filename": note.filename,
        "created_at": note.created_at,
    }
