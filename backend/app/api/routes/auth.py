from collections import defaultdict
from time import monotonic

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.exceptions import (
    TooManyRequestsError,
    UnauthorizedError,
    ValidationDomainError,
)
from app.core.security import create_access_token, hash_password, verify_password
from app.database.connection import get_db
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    TokenResponse,
    UserResponse,
)
from app.services.bootstrap_service import ensure_initial_data

router = APIRouter(prefix="/auth", tags=["Autenticação"])

LOGIN_WINDOW_SECONDS = 300
LOGIN_MAX_ATTEMPTS = 10
_failed_attempts: dict[str, list[float]] = defaultdict(list)


def _check_rate_limit(key: str) -> None:
    now = monotonic()
    recent = [ts for ts in _failed_attempts[key] if now - ts < LOGIN_WINDOW_SECONDS]
    _failed_attempts[key] = recent
    if len(recent) >= LOGIN_MAX_ATTEMPTS:
        raise TooManyRequestsError(
            "Muitas tentativas de login incorretas. Aguarde alguns minutos e tente novamente."
        )


def _record_failed_attempt(key: str) -> None:
    _failed_attempts[key].append(monotonic())


def _clear_failed_attempts(key: str) -> None:
    _failed_attempts.pop(key, None)


def _get_client_ip(request: Request) -> str:
    forwarded_for = request.headers.get("x-forwarded-for", "").strip()
    if forwarded_for:
        first_ip = forwarded_for.split(",")[0].strip()
        if first_ip:
            return first_ip
    real_ip = request.headers.get("x-real-ip", "").strip()
    if real_ip:
        return real_ip
    return request.client.host if request.client else "unknown"


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    client_ip = _get_client_ip(request)
    rate_key = f"{client_ip}:{email}"
    _check_rate_limit(rate_key)

    user = db.scalar(select(User).where(User.email == email))
    if not user and db.scalar(select(User).limit(1)) is None:
        ensure_initial_data(db)
        user = db.scalar(select(User).where(User.email == email))
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        _record_failed_attempt(rate_key)
        raise UnauthorizedError("E-mail ou senha inválidos.")

    _clear_failed_attempts(rate_key)
    token = create_access_token(subject=str(user.id), extra={"email": user.email})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def me(current_admin: User = Depends(get_current_admin)):
    return current_admin


@router.patch("/password")
def change_password(
    payload: ChangePasswordRequest,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_admin.password_hash):
        raise ValidationDomainError("A senha atual informada está incorreta.")

    current_admin.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Senha atualizada com sucesso."}
