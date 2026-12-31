# Prepify

Mock interview and PDF study assistant built with FastAPI, ChromaDB, Groq, Vapi, and React.

## What It Does

- **PDF Study & RAG Chat (`/api/v1/notes/*`)**: Extracts text with PyMuPDF, chunks it with LlamaIndex `SentenceSplitter`, stores document embeddings in ChromaDB scoped by `user_id`, and streams Groq responses.
- **Resume Quiz Generation (`/api/v1/quiz/*`)**: Generates multiple-choice questions from resume text and stores scores in SQLite/PostgreSQL.
- **Voice Mock Interviews (`/api/v1/interview/*`)**: Builds Vapi assistant overrides with optional resume context and evaluates saved transcripts.
- **Auth (`/api/v1/auth/*`)**: Argon2 password hashing, HS256 JWT bearer tokens, and optional Google ID token verification.

## Running Locally

Start ChromaDB, the FastAPI backend, and the Vite frontend:

```bash
# 1. Backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r Backend/requirements.txt
cp .env.example .env  # set GROQ_API_KEY, SECRET_KEY, and optional VAPI_* / GOOGLE_CLIENT_ID
chroma run --host 127.0.0.1 --port 8080 --path /tmp/chroma_store
cd Backend && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# 2. Frontend
cd Frontend && npm install && npm run dev
```

Or run the stack via Docker Compose (`docker-compose up --build`).

## Tests

```bash
cd Backend
pytest -v
```

## Notes

- Set `PREPIFY_ENV=production` and a strong `SECRET_KEY` outside local development.
- Set `VAPI_WEBHOOK_SECRET` if exposing `/api/v1/interview/api/webhook` publicly; otherwise webhook requests are not authenticated.
