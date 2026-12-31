import os
import re
import tempfile
from typing import Optional
from fastapi import APIRouter, HTTPException, Request, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from llama_index.readers.file.pymu_pdf import PyMuPDFReader

from app.config import settings
from app.models import User, PDFData, InterviewRecord
from app.api.deps import get_db, get_current_user
from app.llm import evaluate_interview_transcript

router = APIRouter()


class ConfigRequest(BaseModel):
    name: str
    job_role: str
    experience: str | int
    level: str = "Medium"
    resume_id: Optional[int] = None
    model_name: str = "gpt-4o"
    voice_provider: str = "11labs"
    voice_id: str = "burt"


class EvaluateRequest(BaseModel):
    transcript: Optional[str] = None


def _sanitize_call_id(raw_id: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]", "", raw_id or "unknown_call")
    return cleaned[:100] or "unknown_call"


def _extract_resume_snippet(pdf_blob: bytes, limit: int = 2500) -> str:
    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
        tmp.write(pdf_blob)
        tmp_path = tmp.name
    try:
        docs = PyMuPDFReader().load_data(file_path=tmp_path)
        text = " ".join((d.text or "").strip() for d in docs)
        return re.sub(r"\s+", " ", text).strip()[:limit]
    except Exception:
        return ""
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


async def _build_vapi_config(
    data: ConfigRequest,
    db: AsyncSession,
    current_user: User,
):
    if not settings.VAPI_ASSISTANT_ID:
        raise HTTPException(
            status_code=503,
            detail="VAPI_ASSISTANT_ID is not configured in .env.",
        )

    resume_context = ""
    if data.resume_id:
        res = await db.execute(
            select(PDFData).where(
                PDFData.id == data.resume_id,
                PDFData.user_id == current_user.id,
            )
        )
        pdf = res.scalar_one_or_none()
        if pdf:
            snippet = _extract_resume_snippet(pdf.pdf_blob)
            if snippet:
                resume_context = (
                    f"\n\nCANDIDATE RESUME CONTEXT ({pdf.filename}):\n"
                    f"{snippet}\n"
                    "Tailor your technical and project questions specifically to the skills, projects, and experience listed above."
                )

    experience_str = str(data.experience)
    system_prompt = (
        f"You are the hiring manager at a tech company. You are conducting a strict 5-minute screening interview "
        f"with {data.name} for a {data.job_role} role. The candidate has {experience_str} years of experience. "
        f"The difficulty level is {data.level}. Your style is clear, concise, and professional. Do not lecture. "
        "All questions must be relevant to the provided job role."
        f"{resume_context}\n\n"
        "You MUST strictly follow this interview flow:\n\n"
        "1. **Introduction**: You have already welcomed them. Wait for their confirmation to begin.\n\n"
        "2. **Background Snapshot**: Ask: "
        "'Give me a brief 30–40 second overview of your background and the type of work you've done related to this role.'\n\n"
        "3. **Technical Depth**: Ask the candidate to choose one project relevant to the job role. "
        "Ask: 'Pick one project you're proud of that aligns with this role. In under a minute, explain the problem, your approach, "
        "tools or techniques used, and the business impact.'\n\n"
        "4. **Core Skills Check**: Inform them you will ask 3 rapid questions tailored to the job. "
        "Generate three crisp, role-specific skill checks:\n"
        "   - Question 1: A foundational concept essential to the role.\n"
        "   - Question 2: A practical troubleshooting or decision-making question.\n"
        "   - Question 3: A tool, framework, or technology familiarity question.\n\n"
        "5. **Practical Scenario**: Generate one short applied scenario relevant to the role.\n\n"
        "6. **Role & Communication Fit**: Ask a communication-focused question.\n\n"
        "7. **Wrap-Up**: Say: 'Thank you. Any questions for me?' Then conclude: 'We'll get back to you with next steps.'"
    )

    webhook_url = f"{settings.SERVER_URL.rstrip('/')}/api/v1/interview/api/webhook"

    record = InterviewRecord(
        user_id=current_user.id,
        resume_id=data.resume_id,
        job_role=data.job_role[:120],
        experience=experience_str[:32],
        level=data.level[:64],
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)

    assistant_overrides = {
        "model": {
            "provider": "openai",
            "model": data.model_name,
            "temperature": 0.3,
            "maxTokens": 150,
            "messages": [{"role": "system", "content": system_prompt}],
        },
        "firstMessage": (
            f"Hi {data.name}, thanks for joining. I'm the hiring manager. "
            "This is a quick 5-minute screening to understand your background and fit. Shall we begin?"
        ),
        "maxDurationSeconds": 360,
        "silenceTimeoutSeconds": 40,
        "backgroundSound": "office",
        "backgroundDenoisingEnabled": True,
        "endCallPhrases": [
            "Goodbye",
            "Have a great day",
            "We'll get back to you with next steps",
            "Thank you for your time",
        ],
        "metadata": {
            "interview_record_id": record.id,
            "user_name": data.name,
            "job_role": data.job_role,
            "environment": "production_screening",
        },
    }

    if webhook_url.startswith(("https://", "wss://")):
        assistant_overrides["server"] = {"url": webhook_url}

    return {
        "interviewId": record.id,
        "assistantId": settings.VAPI_ASSISTANT_ID,
        "resumeUsed": bool(resume_context),
        "overrides": assistant_overrides,
    }


@router.post("/api/get-vapi-config")
async def get_vapi_config(
    data: ConfigRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await _build_vapi_config(data, db, current_user)


@router.post("/config")
async def get_vapi_config_alias(
    data: ConfigRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await _build_vapi_config(data, db, current_user)


@router.post("/{interview_id}/evaluate")
async def evaluate_interview(
    interview_id: int,
    payload: EvaluateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(
        select(InterviewRecord).where(
            InterviewRecord.id == interview_id,
            InterviewRecord.user_id == current_user.id,
        )
    )
    record = res.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="Interview record not found")

    transcript = (payload.transcript or record.transcript or "").strip()
    if not transcript:
        raise HTTPException(
            status_code=400,
            detail="No transcript available yet for evaluation.",
        )

    evaluation = await evaluate_interview_transcript(
        job_role=record.job_role,
        level=record.level,
        transcript=transcript,
    )

    record.transcript = transcript
    record.scores_json = evaluation["scores"]
    record.feedback_json = {
        "strengths": evaluation["strengths"],
        "improvements": evaluation["improvements"],
    }
    record.summary = evaluation["summary"]
    await db.commit()

    return {
        "id": record.id,
        "scores": record.scores_json,
        "summary": record.summary,
        "strengths": evaluation["strengths"],
        "improvements": evaluation["improvements"],
    }


@router.get("/history")
async def interview_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(InterviewRecord)
        .where(InterviewRecord.user_id == current_user.id)
        .order_by(desc(InterviewRecord.created_at))
        .limit(20)
    )
    rows = result.scalars().all()
    return [
        {
            "id": r.id,
            "call_id": r.call_id,
            "resume_id": r.resume_id,
            "job_role": r.job_role,
            "experience": r.experience,
            "level": r.level,
            "summary": r.summary,
            "scores": r.scores_json,
            "feedback": r.feedback_json,
            "has_transcript": bool(r.transcript),
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/api/webhook")
async def vapi_webhook_receiver(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    if settings.VAPI_WEBHOOK_SECRET:
        provided = request.headers.get("x-vapi-secret", "")
        if provided != settings.VAPI_WEBHOOK_SECRET:
            raise HTTPException(status_code=401, detail="Invalid webhook secret")

    payload = await request.json()
    message = payload.get("message", {})
    raw_call_id = payload.get("call", {}).get("id", "unknown_call")
    call_id = _sanitize_call_id(raw_call_id)
    metadata = payload.get("assistant", {}).get("metadata", {}) or {}
    record_id = metadata.get("interview_record_id")

    os.makedirs("transcripts", exist_ok=True)
    transcript_path = os.path.join("transcripts", f"{call_id}.txt")

    if message.get("type") == "transcript" and message.get("transcriptType") == "final":
        transcript_text = message.get("transcript", "")
        role = message.get("role", "unknown")
        line = f"{role.upper()}: {transcript_text}\n"
        with open(transcript_path, "a", encoding="utf-8") as f:
            f.write(line)

        if record_id:
            res = await db.execute(
                select(InterviewRecord).where(InterviewRecord.id == record_id)
            )
            record = res.scalar_one_or_none()
            if record:
                record.call_id = call_id
                record.transcript = (record.transcript or "") + line
                await db.commit()

    elif message.get("type") == "end-of-call-report":
        summary = message.get("summary", "N/A")
        with open(transcript_path, "a", encoding="utf-8") as f:
            f.write(f"\n--- SUMMARY ---\n{summary}\n")

        if record_id:
            res = await db.execute(
                select(InterviewRecord).where(InterviewRecord.id == record_id)
            )
            record = res.scalar_one_or_none()
            if record:
                record.call_id = call_id
                record.summary = summary
                await db.commit()

    return {"status": "ok"}
