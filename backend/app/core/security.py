import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Iterable, Optional
from fastapi import Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from backend.app.core.config import settings

security = HTTPBearer(auto_error=False)


def normalize_role(role: str) -> str:
    upper = (role or "").strip().upper()
    if upper in {"ADMIN", "ADMINISTRATOR"}:
        return "ADMIN"
    if upper in {"REVIEWER"}:
        return "REVIEWER"
    if upper in {"OPERATOR"}:
        return "OPERATOR"
    if upper in {"VIEWER"}:
        return "VIEWER"
    return upper or "OPERATOR"


def hash_password(password: str, salt: Optional[str] = None) -> str:
    """Hash password with PBKDF2-HMAC-SHA256 and random per-user salt."""
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        120_000,
    ).hex()
    return f"pbkdf2_sha256${salt}${dk}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify PBKDF2 hash (and legacy salted-with-secret SHA256 hashes during migration)."""
    if not stored_hash:
        return False
    if stored_hash.startswith("pbkdf2_sha256$"):
        try:
            _, salt, expected_dk = stored_hash.split("$", 2)
            actual = hash_password(password, salt=salt)
            return hmac.compare_digest(actual, stored_hash)
        except Exception:
            return False
    # Legacy sha256 fallback check for existing migrated rows
    legacy_hash = hashlib.sha256((password + settings.SECRET_KEY).encode("utf-8")).hexdigest()
    return hmac.compare_digest(legacy_hash, stored_hash)


def _b64_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def _b64_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_jwt_token(
    username: str,
    role: str,
    display_name: str,
    user_id: str = "",
    expires_minutes: Optional[int] = None,
) -> str:
    ttl_min = expires_minutes if expires_minutes is not None else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": username,
        "uid": user_id,
        "username": username,
        "role": normalize_role(role),
        "name": display_name,
        "exp": int(time.time()) + (ttl_min * 60),
    }
    b64_header = _b64_encode(json.dumps(header).encode("utf-8"))
    b64_payload = _b64_encode(json.dumps(payload).encode("utf-8"))
    message = f"{b64_header}.{b64_payload}"
    signature = hmac.new(
        settings.effective_secret_key.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256,
    ).digest()
    return f"{message}.{_b64_encode(signature)}"


def decode_jwt_token(token: str) -> Optional[dict]:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        b64_header, b64_payload, b64_sig = parts
        message = f"{b64_header}.{b64_payload}"
        expected_sig = hmac.new(
            settings.effective_secret_key.encode("utf-8"),
            message.encode("utf-8"),
            hashlib.sha256,
        ).digest()
        actual_sig = _b64_decode(b64_sig)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        payload = json.loads(_b64_decode(b64_payload).decode("utf-8"))
        if payload.get("exp", 0) < time.time():
            return None
        payload["role"] = normalize_role(payload.get("role", ""))
        payload.setdefault("username", payload.get("sub", ""))
        return payload
    except Exception:
        return None


def create_signed_media_token(resource_type: str, resource_id: str, ttl_seconds: Optional[int] = None) -> str:
    """Create a short-lived signed token for private video/evidence streaming."""
    ttl = ttl_seconds or settings.EVIDENCE_TOKEN_TTL_SECONDS
    payload = {
        "rt": resource_type,
        "rid": resource_id,
        "exp": int(time.time()) + ttl,
    }
    b64_payload = _b64_encode(json.dumps(payload).encode("utf-8"))
    sig = hmac.new(
        settings.effective_secret_key.encode("utf-8"),
        b64_payload.encode("utf-8"),
        hashlib.sha256,
    ).digest()
    return f"{b64_payload}.{_b64_encode(sig)}"


def verify_signed_media_token(token: str, expected_type: str, expected_id: str) -> bool:
    try:
        b64_payload, b64_sig = token.split(".", 1)
        expected_sig = hmac.new(
            settings.effective_secret_key.encode("utf-8"),
            b64_payload.encode("utf-8"),
            hashlib.sha256,
        ).digest()
        if not hmac.compare_digest(expected_sig, _b64_decode(b64_sig)):
            return False
        payload = json.loads(_b64_decode(b64_payload).decode("utf-8"))
        if payload.get("exp", 0) < time.time():
            return False
        return payload.get("rt") == expected_type and payload.get("rid") == expected_id
    except Exception:
        return False


def verify_webhook_signature(raw_body: bytes, signature_header: Optional[str]) -> bool:
    """Verify HMAC-SHA256 webhook signature from n8n."""
    if not signature_header:
        return False
    expected = hmac.new(
        settings.N8N_WEBHOOK_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    provided = signature_header.replace("sha256=", "").strip()
    return hmac.compare_digest(expected, provided)


def sign_webhook_payload(raw_body: bytes) -> str:
    sig = hmac.new(
        settings.N8N_WEBHOOK_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return f"sha256={sig}"


async def get_current_user_strict(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> dict:
    """Strict JWT authentication required on all /api/v1 endpoints."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide Bearer token.",
        )
    payload = decode_jwt_token(credentials.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication credentials.",
        )
    return payload


async def get_current_user_or_media_token(
    resource_type: str,
    resource_id: str,
    token: Optional[str] = Query(None),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> bool:
    if token and verify_signed_media_token(token, resource_type, resource_id):
        return True
    if credentials:
        payload = decode_jwt_token(credentials.credentials)
        if payload:
            return True
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Valid authentication or short-lived media token required.",
    )


def require_roles(allowed_roles: Iterable[str]):
    normalized = {normalize_role(r) for r in allowed_roles}

    def role_checker(current_user: dict = Depends(get_current_user_strict)) -> dict:
        user_role = normalize_role(current_user.get("role", ""))
        if user_role not in normalized:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Operation not permitted. Requires role: {', '.join(sorted(normalized))}",
            )
        return current_user

    return role_checker
