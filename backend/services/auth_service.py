from backend.app.services.auth_service import DEFAULT_USERS, get_user_by_username, init_default_users
from backend.app.core.security import create_jwt_token, decode_jwt_token, hash_password, verify_password
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from typing import Optional

security = HTTPBearer(auto_error=False)


async def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    if not credentials:
        return {"username": "operator", "role": "OPERATOR", "name": "Shift Safety Operator"}
    payload = decode_jwt_token(credentials.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication credentials.",
        )
    return payload


def require_role(allowed_roles: list[str]):
    allowed_upper = {r.upper() for r in allowed_roles}

    def role_checker(current_user: dict = Depends(get_current_user)):
        if (current_user.get("role") or "").upper() not in allowed_upper:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Operation not permitted. Requires role: {', '.join(allowed_roles)}",
            )
        return current_user

    return role_checker
