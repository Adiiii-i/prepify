from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from chromadb.api.models.Collection import Collection
from llama_index.core.node_parser import SentenceSplitter
from typing import Optional
import logging
import uuid

from app.models import User, QuizRecord
from app.api.deps import get_db, get_current_user, get_chroma_collection
from app.schema import Quiz_input, QuizOutput, IngestRequest
from app.schema.models import QuizSubmitRequest
from app.llm import call_llm
from .prompts import SYSTEM_PROMPT

router = APIRouter()
logger = logging.getLogger("uvicorn.error")


async def search_logic(
    query: str,
    collection: Collection,
    filter_dict: Optional[dict] = None,
) -> str:
    try:
        kwargs: dict = {"query_texts": [query], "n_results": 5}
        if filter_dict:
            kwargs["where"] = filter_dict
        results = await collection.query(**kwargs)

        if results and results.get("documents") and len(results["documents"]) > 0:
            raw_docs = results["documents"][0]
            valid_docs = [str(doc) for doc in raw_docs if doc is not None]
            return " ".join(valid_docs)
        return ""
    except Exception as e:
        logger.error(f"Chroma search error: {e}")
        return ""


@router.get("/search_docs")
async def search_documents(
    query: str,
    collection: Collection = Depends(get_chroma_collection),
    current_user: User = Depends(get_current_user),
):
    return await search_logic(query, collection, filter_dict={"user_id": current_user.id})


@router.get("/history")
async def quiz_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(QuizRecord)
        .where(QuizRecord.user_id == current_user.id)
        .order_by(desc(QuizRecord.created_at))
        .limit(20)
    )
    rows = result.scalars().all()
    return [
        {
            "id": r.id,
            "source_type": r.source_type,
            "difficulty": r.difficulty,
            "question_count": r.question_count,
            "score": r.score,
            "prompt_summary": r.prompt_summary,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/{quiz_id}/submit")
async def submit_quiz_score(
    quiz_id: int,
    payload: QuizSubmitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(
        select(QuizRecord).where(
            QuizRecord.id == quiz_id,
            QuizRecord.user_id == current_user.id,
        )
    )
    record = res.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Quiz record not found")

    record.score = min(payload.score, payload.total)
    record.question_count = payload.total
    await db.commit()
    return {
        "id": record.id,
        "score": record.score,
        "question_count": record.question_count,
        "percent": round((record.score / max(1, record.question_count)) * 100),
    }


@router.post("/resume", response_model=QuizOutput, status_code=status.HTTP_201_CREATED)
async def generate_quiz_resume(
    Input_model: Quiz_input,
    collection: Collection = Depends(get_chroma_collection),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not Input_model.parsed_doc.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Resume text cannot be empty.",
        )

    try:
        query = f"{Input_model.parsed_doc[:1000]} {Input_model.user_prompt}"
        retrieved_context = await search_logic(
            query, collection, filter_dict={"user_id": current_user.id}
        )
        prompt = await prompt_builder(
            Input_model.parsed_doc,
            Input_model.user_prompt,
            retrieved_context,
            num_questions=Input_model.num_questions,
            difficulty=Input_model.difficulty,
        )
        quiz_data_obj = await call_llm(prompt)

        rec = QuizRecord(
            user_id=current_user.id,
            source_type="resume",
            difficulty=Input_model.difficulty,
            question_count=len(quiz_data_obj.quiz),
            prompt_summary=(Input_model.user_prompt or "")[:255],
        )
        db.add(rec)
        await db.commit()
        await db.refresh(rec)
        quiz_data_obj.quiz_id = rec.id
        return quiz_data_obj

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate resume quiz: {str(e)}",
        )


async def ingest_logic(
    input_data: IngestRequest,
    collection: Collection,
    user_id: Optional[int] = None,
):
    splitter = SentenceSplitter(chunk_size=1000, chunk_overlap=100)
    chunks = splitter.split_text(input_data.parsed_doc) or [input_data.parsed_doc]
    base_id = input_data.id if input_data.id else str(uuid.uuid4())

    ids = [f"{base_id}_{i}" for i in range(len(chunks))]
    metadatas = [
        {
            "source": "quiz_notes",
            "user_prompt": input_data.user_prompt or "",
            **({"user_id": user_id} if user_id is not None else {}),
        }
        for _ in chunks
    ]
    await collection.add(ids=ids, documents=chunks, metadatas=metadatas)

    return {
        "status": "success",
        "id": base_id,
        "chunks_ingested": len(chunks),
        "stored_prompt": input_data.user_prompt,
    }


@router.post("/ingest", status_code=status.HTTP_201_CREATED)
async def ingest_data(
    input_data: IngestRequest,
    collection: Collection = Depends(get_chroma_collection),
    current_user: User = Depends(get_current_user),
):
    try:
        return await ingest_logic(input_data, collection, user_id=current_user.id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Ingestion failed: {str(e)}",
        )


@router.post("/notes", response_model=QuizOutput, status_code=status.HTTP_201_CREATED)
async def generate_quiz_notes(
    Input_model: IngestRequest,
    collection: Collection = Depends(get_chroma_collection),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not Input_model.parsed_doc.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Notes text cannot be empty.",
        )

    try:
        await ingest_logic(Input_model, collection, user_id=current_user.id)

        query = Input_model.user_prompt or Input_model.parsed_doc[:500]
        retrieved_context = await search_logic(
            query, collection, filter_dict={"user_id": current_user.id}
        )
        prompt = await prompt_builder(
            Input_model.parsed_doc,
            Input_model.user_prompt or "Generate a quiz based on these notes.",
            retrieved_context,
            num_questions=Input_model.num_questions,
            difficulty=Input_model.difficulty,
        )
        quiz_data_obj = await call_llm(prompt)

        rec = QuizRecord(
            user_id=current_user.id,
            source_type="notes",
            difficulty=Input_model.difficulty,
            question_count=len(quiz_data_obj.quiz),
            prompt_summary=(Input_model.user_prompt or "")[:255],
        )
        db.add(rec)
        await db.commit()
        await db.refresh(rec)
        quiz_data_obj.quiz_id = rec.id
        return quiz_data_obj

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate notes quiz: {str(e)}",
        )


async def prompt_builder(
    parsed_doc: str,
    user_prompt: str,
    docs: str = "",
    num_questions: int = 10,
    difficulty: str = "Medium",
) -> str:
    return SYSTEM_PROMPT.format(
        user_prompt=user_prompt,
        parsed_info=parsed_doc,
        retrieved_docs=docs or "None",
        num_questions=num_questions,
        difficulty=difficulty,
    )
