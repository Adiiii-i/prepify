from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timedelta, timezone

from app.models import User, PDFData, ChatSession, ChatMessage, InterviewRecord, QuizRecord
from app.api.deps import get_db, get_current_user

router = APIRouter()


@router.get("/stats")
async def get_dashboard_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notes_count = (
        await db.execute(
            select(func.count(PDFData.id)).where(PDFData.user_id == current_user.id)
        )
    ).scalar() or 0

    sessions_count = (
        await db.execute(
            select(func.count(ChatSession.id)).where(ChatSession.user_id == current_user.id)
        )
    ).scalar() or 0

    messages_count = (
        await db.execute(
            select(func.count(ChatMessage.id))
            .join(ChatSession, ChatMessage.session_id == ChatSession.id)
            .where(ChatSession.user_id == current_user.id)
        )
    ).scalar() or 0

    interviews_result = (
        await db.execute(
            select(InterviewRecord)
            .where(InterviewRecord.user_id == current_user.id)
            .order_by(InterviewRecord.created_at.desc())
        )
    ).scalars().all()
    interviews_count = len(interviews_result)

    quizzes_result = (
        await db.execute(
            select(QuizRecord)
            .where(QuizRecord.user_id == current_user.id)
            .order_by(QuizRecord.created_at.desc())
        )
    ).scalars().all()
    quizzes_count = len(quizzes_result)

    # Real average quiz score %
    scored_quizzes = [q for q in quizzes_result if q.score is not None and q.question_count > 0]
    avg_quiz_pct = (
        round(sum((q.score / q.question_count) * 100 for q in scored_quizzes) / len(scored_quizzes))
        if scored_quizzes
        else None
    )

    # Real average interview scores
    scored_interviews = [iv.scores_json for iv in interviews_result if isinstance(iv.scores_json, dict)]
    if scored_interviews:
        readiness = {
            "confidence": round(sum(s.get("confidence", 0) for s in scored_interviews) / len(scored_interviews)),
            "clarity": round(sum(s.get("clarity", 0) for s in scored_interviews) / len(scored_interviews)),
            "accuracy": avg_quiz_pct if avg_quiz_pct is not None else round(
                sum(s.get("technical_depth", 0) for s in scored_interviews) / len(scored_interviews)
            ),
            "speed": round(sum(s.get("communication", 0) for s in scored_interviews) / len(scored_interviews)),
            "is_real": True,
        }
    else:
        readiness = {
            "confidence": min(interviews_count * 20 + notes_count * 12, 95),
            "clarity": min(messages_count * 4 + sessions_count * 10, 95),
            "accuracy": avg_quiz_pct if avg_quiz_pct is not None else min(quizzes_count * 15, 95),
            "speed": min(interviews_count * 15 + quizzes_count * 12 + notes_count * 8, 95),
            "is_real": avg_quiz_pct is not None,
        }

    recent_notes = [
        {
            "id": f"note-{row.id}",
            "type": "note",
            "title": row.filename,
            "date": row.created_at.isoformat() if row.created_at else None,
        }
        for row in (
            await db.execute(
                select(PDFData.id, PDFData.filename, PDFData.created_at)
                .where(PDFData.user_id == current_user.id)
                .order_by(PDFData.created_at.desc())
                .limit(5)
            )
        ).all()
    ]

    recent_sessions = [
        {
            "id": f"chat-{row.id}",
            "type": "chat",
            "title": row.name,
            "date": row.created_at.isoformat() if row.created_at else None,
        }
        for row in (
            await db.execute(
                select(ChatSession.id, ChatSession.name, ChatSession.created_at)
                .where(ChatSession.user_id == current_user.id)
                .order_by(ChatSession.created_at.desc())
                .limit(5)
            )
        ).all()
    ]

    recent_interviews = [
        {
            "id": f"interview-{iv.id}",
            "type": "interview",
            "title": f"{iv.job_role} ({iv.level})",
            "date": iv.created_at.isoformat() if iv.created_at else None,
        }
        for iv in interviews_result[:5]
    ]

    recent_quizzes = [
        {
            "id": f"quiz-{q.id}",
            "type": "quiz",
            "title": (
                f"{q.source_type.title()} Quiz · {q.score}/{q.question_count}"
                if q.score is not None
                else f"{q.source_type.title()} Quiz · {q.question_count} Qs"
            ),
            "date": q.created_at.isoformat() if q.created_at else None,
        }
        for q in quizzes_result[:5]
    ]

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    thirty_days_ago = now - timedelta(days=30)
    one_year_ago = now - timedelta(days=365)

    note_days = {
        row[0]
        for row in (
            await db.execute(
                select(func.date(PDFData.created_at))
                .where(PDFData.user_id == current_user.id, PDFData.created_at >= thirty_days_ago)
                .distinct()
            )
        ).all()
        if row[0]
    }
    msg_days = {
        row[0]
        for row in (
            await db.execute(
                select(func.date(ChatMessage.created_at))
                .join(ChatSession, ChatMessage.session_id == ChatSession.id)
                .where(
                    ChatSession.user_id == current_user.id,
                    ChatMessage.created_at >= thirty_days_ago,
                )
                .distinct()
            )
        ).all()
        if row[0]
    }
    quiz_days = {
        row[0]
        for row in (
            await db.execute(
                select(func.date(QuizRecord.created_at))
                .where(
                    QuizRecord.user_id == current_user.id,
                    QuizRecord.created_at >= thirty_days_ago,
                )
                .distinct()
            )
        ).all()
        if row[0]
    }
    interview_days = {
        row[0]
        for row in (
            await db.execute(
                select(func.date(InterviewRecord.created_at))
                .where(
                    InterviewRecord.user_id == current_user.id,
                    InterviewRecord.created_at >= thirty_days_ago,
                )
                .distinct()
            )
        ).all()
        if row[0]
    }

    active_days = len(note_days | msg_days | quiz_days | interview_days)

    all_activity = sorted(
        recent_notes + recent_sessions + recent_interviews + recent_quizzes,
        key=lambda x: x["date"] or "",
        reverse=True,
    )[:6]

    yearly_streak: dict[str, int] = {}
    for model, user_col, date_col in [
        (PDFData, PDFData.user_id, PDFData.created_at),
        (QuizRecord, QuizRecord.user_id, QuizRecord.created_at),
        (InterviewRecord, InterviewRecord.user_id, InterviewRecord.created_at),
    ]:
        rows = (
            await db.execute(
                select(func.date(date_col), func.count(model.id))
                .where(user_col == current_user.id, date_col >= one_year_ago)
                .group_by(func.date(date_col))
            )
        ).all()
        for row in rows:
            key = str(row[0])
            yearly_streak[key] = yearly_streak.get(key, 0) + row[1]

    msg_rows = (
        await db.execute(
            select(func.date(ChatMessage.created_at), func.count(ChatMessage.id))
            .join(ChatSession, ChatMessage.session_id == ChatSession.id)
            .where(ChatSession.user_id == current_user.id, ChatMessage.created_at >= one_year_ago)
            .group_by(func.date(ChatMessage.created_at))
        )
    ).all()
    for row in msg_rows:
        key = str(row[0])
        yearly_streak[key] = yearly_streak.get(key, 0) + row[1]

    return {
        "username": current_user.username,
        "notes_count": notes_count,
        "sessions_count": sessions_count,
        "messages_count": messages_count,
        "interviews_count": interviews_count,
        "quizzes_count": quizzes_count,
        "avg_quiz_pct": avg_quiz_pct,
        "readiness": readiness,
        "active_days_last_30": active_days,
        "recent_activity": all_activity,
        "yearly_streak": yearly_streak,
    }
