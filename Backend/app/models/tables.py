from sqlalchemy import String, Integer, Boolean, LargeBinary, JSON, ForeignKey, Text, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import datetime, timezone
from app.database import Base
from typing import List, Optional


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))

    pdf_data: Mapped[List["PDFData"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    interview_records: Mapped[List["InterviewRecord"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    quiz_records: Mapped[List["QuizRecord"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class PDFData(Base):
    __tablename__ = "pdf_data"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    filename: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    pdf_blob: Mapped[bytes] = mapped_column(LargeBinary)
    pdf_embedding: Mapped[list[float]] = mapped_column(JSON)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))

    user: Mapped["User"] = relationship(back_populates="pdf_data")
    chat_sessions: Mapped[List["ChatSession"]] = relationship(
        back_populates="pdf_data", cascade="all, delete-orphan"
    )


class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    pdf_id: Mapped[int] = mapped_column(ForeignKey("pdf_data.id"))
    pdf_data: Mapped["PDFData"] = relationship(back_populates="chat_sessions")

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))

    messages: Mapped[List["ChatMessage"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("chat_sessions.id"))
    session: Mapped["ChatSession"] = relationship(back_populates="messages")

    role: Mapped[str] = mapped_column(String(20))
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class InterviewRecord(Base):
    __tablename__ = "interview_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    call_id: Mapped[Optional[str]] = mapped_column(String(128), index=True, nullable=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    resume_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    job_role: Mapped[str] = mapped_column(String(120))
    experience: Mapped[str] = mapped_column(String(32), default="0")
    level: Mapped[str] = mapped_column(String(64), default="Medium")
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    transcript: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    scores_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    feedback_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    user: Mapped[Optional["User"]] = relationship(back_populates="interview_records")


class QuizRecord(Base):
    __tablename__ = "quiz_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    source_type: Mapped[str] = mapped_column(String(32), default="resume")
    difficulty: Mapped[str] = mapped_column(String(32), default="Medium")
    question_count: Mapped[int] = mapped_column(Integer, default=10)
    score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    prompt_summary: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    user: Mapped["User"] = relationship(back_populates="quiz_records")


class DemoCoupon(Base):
    __tablename__ = "demo_coupons"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    benefit: Mapped[str] = mapped_column(String(150))
    max_uses: Mapped[int] = mapped_column(Integer, default=100)
    uses_count: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)
