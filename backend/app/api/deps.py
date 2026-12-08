"""Shared FastAPI dependencies: DB session, current-user auth guard, repo/service factories."""
import uuid

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User
from app.repositories.finding_repository import FindingRepository
from app.repositories.job_repository import JobRepository
from app.repositories.program_repository import ProgramRepository
from app.repositories.target_repository import TargetRepository
from app.repositories.user_repository import UserRepository

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        raise credentials_exception

    user_repo = UserRepository(db)
    try:
        user = user_repo.get(uuid.UUID(payload["sub"]))
    except (KeyError, ValueError):
        raise credentials_exception
    if not user or not user.is_active:
        raise credentials_exception
    return user


def get_user_repo(db: Session = Depends(get_db)) -> UserRepository:
    return UserRepository(db)


def get_program_repo(db: Session = Depends(get_db)) -> ProgramRepository:
    return ProgramRepository(db)


def get_target_repo(db: Session = Depends(get_db)) -> TargetRepository:
    return TargetRepository(db)


def get_job_repo(db: Session = Depends(get_db)) -> JobRepository:
    return JobRepository(db)


def get_finding_repo(db: Session = Depends(get_db)) -> FindingRepository:
    return FindingRepository(db)
