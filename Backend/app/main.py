from contextlib import asynccontextmanager
from datetime import datetime, timezone
import asyncio
import chromadb
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text, select

from app.api.v1.api import api_router
from app.config import settings
from app.database import Base, engine, async_session_maker
from app.models import DemoCoupon

load_dotenv()

SEED_COUPONS = [
    ("FREEDEMO", "100% Free Demo Access", 500),
    ("PREPIFYFREE", "Free Trial Demo Unlocked", 500),
    ("DEMO2025", "Full Demo Preview Enabled", 500),
    ("WELCOME", "Welcome Free Demo Credit", 500),
]


async def _ensure_extra_columns(conn):
    """Idempotently add new columns to existing SQLite tables."""
    migrations = [
        ("interview_records", "resume_id", "INTEGER"),
        ("interview_records", "scores_json", "JSON"),
        ("interview_records", "feedback_json", "JSON"),
        ("quiz_records", "difficulty", "VARCHAR(32) DEFAULT 'Medium'"),
        ("quiz_records", "score", "INTEGER"),
    ]
    for table, col, col_type in migrations:
        try:
            res = await conn.execute(text(f"PRAGMA table_info({table})"))
            existing = {row[1] for row in res.fetchall()}
            if col not in existing:
                await conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {col_type}"))
        except Exception as e:
            print(f"⚠️ Migration note ({table}.{col}): {e}")


async def _seed_coupons():
    async with async_session_maker() as session:
        for code, benefit, max_uses in SEED_COUPONS:
            exists = (
                await session.execute(select(DemoCoupon).where(DemoCoupon.code == code))
            ).scalar_one_or_none()
            if not exists:
                session.add(DemoCoupon(code=code, benefit=benefit, max_uses=max_uses))
        await session.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("🏗️ Server starting:", datetime.now(timezone.utc).isoformat())
    async with engine.begin() as conn:
        if settings.DATABASE_URL.startswith("sqlite"):
            await conn.execute(text("PRAGMA journal_mode=WAL"))
            await conn.execute(text("PRAGMA synchronous=NORMAL"))
            await conn.execute(text("PRAGMA busy_timeout=5000"))
        await conn.run_sync(Base.metadata.create_all)
        await _ensure_extra_columns(conn)

    await _seed_coupons()

    retries = 5
    for i in range(retries):
        try:
            client = await chromadb.AsyncHttpClient(
                host=settings.chroma_host,
                port=settings.chroma_port,
                ssl=settings.chroma_ssl,
            )
            collection = await client.get_or_create_collection(settings.chroma_collection)
            app.state.chroma_client = client
            app.state.chroma_collection = collection
            count = await collection.count()
            print(f"✅ Loaded Chroma collection '{settings.chroma_collection}' ({count} docs).")
            break
        except Exception as e:
            if i < retries - 1:
                wait_time = (i + 1) * 3
                print(f"⚠️ ChromaDB retry {i + 1}/{retries} in {wait_time}s: {e}")
                await asyncio.sleep(wait_time)
            else:
                print(f"❌ ChromaDB unavailable after {retries} attempts: {e}")

    print("✅ Database tables & demo coupons ready!")
    yield
    print("🧹 Server shutting down:", datetime.now(timezone.utc).isoformat())


app = FastAPI(
    title=settings.APP_NAME,
    description=settings.APP_DESCRIPTION,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


@app.get("/", tags=["Health"])
async def root():
    return {
        "status": "healthy",
        "message": f"{settings.APP_NAME} is running",
        "version": settings.APP_VERSION,
    }


@app.get("/api/v1/health", tags=["Health"])
async def health_check():
    db_ok = False
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    chroma_info: dict = {"connected": False}
    collection = getattr(app.state, "chroma_collection", None)
    if collection is not None:
        try:
            count = await collection.count()
            chroma_info = {
                "connected": True,
                "collection": settings.chroma_collection,
                "documents": count,
            }
        except Exception as e:
            chroma_info = {"connected": False, "error": str(e)}

    return {
        "status": "healthy" if (db_ok and chroma_info["connected"]) else "degraded",
        "version": settings.APP_VERSION,
        "database": {"connected": db_ok},
        "chromadb": chroma_info,
        "services": {
            "groq_configured": bool(settings.GROQ_API_KEY),
            "vapi_configured": bool(settings.VAPI_ASSISTANT_ID and settings.VAPI_PRIVATE_KEY),
            "google_oauth_configured": bool(settings.GOOGLE_CLIENT_ID),
        },
    }
