from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite+aiosqlite:///./student.db"
    SECRET_KEY: str = "prepify-change-this-secret-key"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    DEBUG: bool = False
    SERVER_URL: str = "http://localhost:8000"
    MAX_UPLOAD_MB: int = 20

    APP_NAME: str = "Prepify"
    APP_VERSION: str = "1.0.0"
    APP_DESCRIPTION: str = "Prepify AI Interview & Study Assistant API"

    CORS_ORIGINS: list = ["*"]

    chroma_host: str = "127.0.0.1"
    chroma_port: int = 8080
    chroma_ssl: bool = False
    chroma_collection: str = "prepai_collection"

    GROQ_API_KEY: str

    VAPI_ASSISTANT_ID: str = ""
    VAPI_PRIVATE_KEY: str = ""
    VAPI_PUBLIC_KEY: str = ""

    GOOGLE_CLIENT_ID: str = ""

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
