import os
import pytest
from fastapi import HTTPException
from jose import jwt

os.environ.setdefault("GROQ_API_KEY", "test-key")

from app.api.deps import get_current_user
from app.api.v1.endpoints.interview import vapi_webhook_receiver
from app.config import settings
from app.core.security import create_access_token, get_password_hash, verify_password
from app.llm import _normalize_quiz_payload
from starlette.requests import Request


def test_argon2_does_not_truncate_long_passwords():
    prefix = "a" * 72
    p1 = prefix + "_first_suffix"
    p2 = prefix + "_second_suffix"
    hashed = get_password_hash(p1)
    assert verify_password(p1, hashed) is True
    assert verify_password(p2, hashed) is False


def test_jwt_roundtrip():
    token = create_access_token({"sub": "alice"})
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    assert payload["sub"] == "alice"


def test_cors_does_not_default_to_wildcard_with_credentials():
    assert "*" not in settings.CORS_ORIGINS


@pytest.mark.asyncio
async def test_get_current_user_rejects_missing_and_invalid_tokens():
    with pytest.raises(HTTPException) as exc:
        await get_current_user(credentials=None, token_query=None, db=None)
    assert exc.value.status_code == 401

    with pytest.raises(HTTPException) as exc2:
        await get_current_user(credentials=None, token_query="not.a.jwt", db=None)
    assert exc2.value.status_code == 401


def test_normalize_quiz_payload():
    assert _normalize_quiz_payload([{"q": 1}]) == {"quiz": [{"q": 1}]}
    assert _normalize_quiz_payload({"quiz": [{"q": 1}]}) == {"quiz": [{"q": 1}]}
    assert _normalize_quiz_payload({"questions": [{"q": 1}]}) == {"quiz": [{"q": 1}]}
    with pytest.raises(ValueError):
        _normalize_quiz_payload({"empty": "no list"})


@pytest.mark.asyncio
async def test_vapi_webhook_enforces_secret_when_configured(monkeypatch):
    monkeypatch.setattr(settings, "VAPI_WEBHOOK_SECRET", "top-secret")
    req = Request({"type": "http", "headers": [(b"x-vapi-secret", b"wrong")]})
    with pytest.raises(HTTPException) as exc:
        await vapi_webhook_receiver(request=req, db=None)
    assert exc.value.status_code == 401

