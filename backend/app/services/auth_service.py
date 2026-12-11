from typing import List, Optional
from sqlalchemy.orm import Session

from backend.app.core.security import hash_password, normalize_role
from backend.app.models.user import User

DEFAULT_USERS = [
    {
        "username": "operator",
        "email": "operator@safegrid.local",
        "password": "operator123",
        "role": "OPERATOR",
        "display_name": "Shift Safety Operator",
    },
    {
        "username": "reviewer",
        "email": "reviewer@safegrid.local",
        "password": "reviewer123",
        "role": "REVIEWER",
        "display_name": "Senior Incident Reviewer",
    },
    {
        "username": "admin",
        "email": "admin@safegrid.local",
        "password": "admin123",
        "role": "ADMIN",
        "display_name": "Chief Security Admin",
    },
    {
        "username": "viewer",
        "email": "viewer@safegrid.local",
        "password": "viewer123",
        "role": "VIEWER",
        "display_name": "External Auditor / Viewer",
    },
]


def init_default_users(db: Session) -> None:
    for u in DEFAULT_USERS:
        existing = db.query(User).filter_by(username=u["username"]).first()
        if not existing:
            db.add(
                User(
                    username=u["username"],
                    email=u["email"],
                    hashed_password=hash_password(u["password"]),
                    role=normalize_role(u["role"]),
                    display_name=u["display_name"],
                    is_active=True,
                )
            )
        else:
            existing.role = normalize_role(existing.role)
    db.commit()


def list_users(db: Session) -> List[User]:
    return db.query(User).order_by(User.created_at.asc()).all()


def get_user_by_username(db: Session, username: str) -> Optional[User]:
    return db.query(User).filter_by(username=username).first()
