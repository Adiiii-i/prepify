from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import timedelta
import json
import secrets
import urllib.parse
import urllib.request

from app.schema import UserCreate, LoginRequest
from app.schema.models import LoginResponse
from app.models import User, DemoCoupon
from app.core import verify_password, get_password_hash, create_access_token
from app.api.deps import get_db
from app.config import settings


router = APIRouter()

VALID_DEMO_COUPONS = {
    "FREEDEMO": "100% Free Demo Access",
    "PREPIFYFREE": "Free Trial Demo Unlocked",
    "DEMO2025": "Full Demo Preview Enabled",
    "WELCOME": "Welcome Free Demo Credit",
}


class GoogleAuthRequest(BaseModel):
    credential: str


class CouponRequest(BaseModel):
    code: str


@router.post("/register", response_model=dict)
async def register(user: UserCreate, db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(select(User).filter(User.email == user.email))
        existing_user = result.scalar_one_or_none()

        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered",
            )
        new_user = User(
            username=user.username,
            email=user.email,
            hashed_password=get_password_hash(user.password),
        )
        db.add(new_user)
        await db.commit()

        return {"message": "User registered successfully", "username": user.username}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Registration failed: {str(e)}",
        )


@router.post("/login", response_model=LoginResponse)
async def login(request: LoginRequest, db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(select(User).filter(User.email == request.email))
        user = result.scalar_one_or_none()

        if not user or not verify_password(request.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user.username},
            expires_deltas=access_token_expires,
        )

        return LoginResponse(
            access_token=access_token,
            token_type="bearer",
            username=user.username,
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Login failed: {str(e)}",
        )


@router.post("/google", response_model=LoginResponse)
async def google_auth(payload: GoogleAuthRequest, db: AsyncSession = Depends(get_db)):
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID to .env and VITE_GOOGLE_CLIENT_ID to Frontend/.env.",
        )

    try:
        query = urllib.parse.urlencode({"id_token": payload.credential})
        url = f"https://oauth2.googleapis.com/tokeninfo?{query}"
        req = urllib.request.Request(url, headers={"User-Agent": "Prepify/1.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            token_info = json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google token: {str(e)}",
        )

    if token_info.get("aud") != settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google token audience mismatch",
        )

    if str(token_info.get("email_verified", "")).lower() != "true":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account email is not verified",
        )

    email = token_info.get("email")
    name = token_info.get("name") or (email.split("@")[0] if email else "user")
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google account did not provide an email address",
        )

    result = await db.execute(select(User).filter(User.email == email))
    user = result.scalar_one_or_none()

    if not user:
        base_username = "".join(ch for ch in name.lower().replace(" ", "_") if ch.isalnum() or ch == "_")[:20] or "user"
        candidate = base_username
        suffix = 1
        while True:
            existing = await db.execute(select(User).filter(User.username == candidate))
            if existing.scalar_one_or_none() is None:
                break
            suffix += 1
            candidate = f"{base_username}_{suffix}"

        user = User(
            username=candidate,
            email=email,
            hashed_password=get_password_hash(secrets.token_urlsafe(32)),
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username},
        expires_deltas=access_token_expires,
    )

    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        username=user.username,
    )


@router.post("/apply-coupon")
async def apply_coupon(payload: CouponRequest, db: AsyncSession = Depends(get_db)):
    normalized = payload.code.strip().upper()
    if not normalized:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a coupon code.",
        )

    res = await db.execute(select(DemoCoupon).where(DemoCoupon.code == normalized))
    coupon = res.scalar_one_or_none()
    if coupon is not None:
        if not coupon.active or coupon.uses_count >= coupon.max_uses:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Coupon '{normalized}' is expired or has reached its usage limit.",
            )
        coupon.uses_count += 1
        await db.commit()
        return {
            "valid": True,
            "code": coupon.code,
            "benefit": coupon.benefit,
            "uses_remaining": max(0, coupon.max_uses - coupon.uses_count),
            "message": f"Coupon {coupon.code} applied — {coupon.benefit}!",
        }

    benefit = VALID_DEMO_COUPONS.get(normalized)
    if not benefit:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid coupon code '{normalized}'. Try FREEDEMO or PREPIFYFREE.",
        )

    return {
        "valid": True,
        "code": normalized,
        "benefit": benefit,
        "message": f"Coupon {normalized} applied — {benefit}!",
    }
