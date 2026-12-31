import os
from pydantic_settings import BaseSettings

_DEV_DEFAULT_SECRET = "prepify-dev-secret-change-in-production"


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite+aiosqlite:///./student.db"
    SECRET_KEY: str = _DEV_DEFAULT_SECRET
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    DEBUG: bool = False
    SERVER_URL: str = "http://localhost:8000"
    MAX_UPLOAD_MB: int = 20

    APP_NAME: str = "Prepify"
    APP_VERSION: str = "1.0.0"
    APP_DESCRIPTION: str = "Prepify AI Interview & Study Assistant API"

    # Avoid wildcard '*' when allow_credentials=True in CORSMiddleware
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    chroma_host: str = "127.0.0.1"
    chroma_port: int = 8080
    chroma_ssl: bool = False
    chroma_collection: str = "prepai_collection"

    GROQ_API_KEY: str = ""

    VAPI_ASSISTANT_ID: str = ""
    VAPI_PRIVATE_KEY: str = ""
    VAPI_PUBLIC_KEY: str = ""
    VAPI_WEBHOOK_SECRET: str = ""

    GOOGLE_CLIENT_ID: str = ""

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
if not settings.DEBUG and settings.SECRET_KEY == _DEV_DEFAULT_SECRET and os.getenv("PREPIFY_ENV") == "production":
    raise RuntimeError("SECRET_KEY must be explicitly configured in production")
