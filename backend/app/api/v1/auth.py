from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from backend.app.core.security import create_jwt_token, get_current_user_strict, verify_password
from backend.app.database.session import get_db
from backend.app.models.audit import AuditLog
from backend.app.models.user import User
from backend.app.schemas.auth import LoginRequest, LoginResponse

router = APIRouter(prefix="/api/v1/auth", tags=["Auth v1"])


@router.post("/login", response_model=LoginResponse)
def login(creds: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(username=creds.username).first()
    if not user or not user.is_active or not verify_password(creds.password, user.hashed_password):
        db.add(
            AuditLog(
                user_id=creds.username,
                user_role="UNKNOWN",
                action="AUTH_LOGIN_FAILED",
                entity_type="auth",
                entity_id=creds.username,
                outcome="FAILURE",
                ip_address=request.client.host if request.client else None,
            )
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    token = create_jwt_token(
        username=user.username,
        role=user.role,
        display_name=user.display_name,
        user_id=user.id,
    )
    db.add(
        AuditLog(
            user_id=user.username,
            user_role=user.role,
            action="AUTH_LOGIN_SUCCESS",
            entity_type="auth",
            entity_id=user.id,
            outcome="SUCCESS",
            ip_address=request.client.host if request.client else None,
        )
    )
    db.commit()
    return LoginResponse(
        token=token,
        user_id=user.id,
        username=user.username,
        role=user.role,
        display_name=user.display_name,
    )


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user_strict)):
    return current_user
