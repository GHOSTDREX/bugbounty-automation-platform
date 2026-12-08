"""Auth endpoints: register, login, refresh."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, get_user_repo
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import GoogleAuthRequest, PasswordChange, ProfileUpdate, Token, TokenRefreshRequest, UserLogin, UserRegister
from app.schemas.user import UserRead
from app.services.auth_service import AuthError, AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, user_repo: UserRepository = Depends(get_user_repo)):
    service = AuthService(user_repo)
    try:
        return service.register(payload)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))


@router.post("/login", response_model=Token)
def login(payload: UserLogin, user_repo: UserRepository = Depends(get_user_repo)):
    service = AuthService(user_repo)
    try:
        user = service.authenticate(payload)
        return service.issue_tokens(user)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e))


@router.post("/refresh", response_model=Token)
def refresh(payload: TokenRefreshRequest, user_repo: UserRepository = Depends(get_user_repo)):
    service = AuthService(user_repo)
    try:
        return service.refresh(payload.refresh_token)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e))


@router.get("/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/google", response_model=Token)
def google_login(payload: GoogleAuthRequest, user_repo: UserRepository = Depends(get_user_repo)):
    service = AuthService(user_repo)
    try:
        user = service.authenticate_google(payload.id_token)
        return service.issue_tokens(user)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e))


@router.patch("/me", response_model=UserRead)
def update_profile(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    user_repo: UserRepository = Depends(get_user_repo),
):
    service = AuthService(user_repo)
    return service.update_profile(current_user, payload)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: PasswordChange,
    current_user: User = Depends(get_current_user),
    user_repo: UserRepository = Depends(get_user_repo),
):
    service = AuthService(user_repo)
    try:
        service.change_password(current_user, payload)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
