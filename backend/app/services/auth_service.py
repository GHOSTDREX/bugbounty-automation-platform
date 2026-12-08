"""Authentication business logic: registration, login, token issuance, Google Sign-In, profile management."""
import uuid

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.core.config import settings
from app.core.logging import get_logger
from app.core.security import create_access_token, create_refresh_token, decode_token, hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import PasswordChange, ProfileUpdate, Token, UserLogin, UserRegister

logger = get_logger(__name__)


class AuthError(Exception):
    """Raised for any authentication failure (bad credentials, duplicate email, etc.)."""


class AuthService:
    def __init__(self, user_repo: UserRepository):
        self.user_repo = user_repo

    def register(self, payload: UserRegister) -> User:
        if self.user_repo.get_by_email(payload.email):
            raise AuthError("A user with this email already exists.")
        user = User(
            email=payload.email,
            hashed_password=hash_password(payload.password),
            full_name=payload.full_name,
        )
        user = self.user_repo.create(user)
        logger.info("New user registered: %s", user.email)
        return user

    def authenticate(self, payload: UserLogin) -> User:
        user = self.user_repo.get_by_email(payload.email)
        if not user or not user.hashed_password or not verify_password(payload.password, user.hashed_password):
            raise AuthError("Invalid email or password.")
        if not user.is_active:
            raise AuthError("This account is disabled.")
        return user

    def authenticate_google(self, id_token_str: str) -> User:
        if not settings.GOOGLE_CLIENT_ID:
            raise AuthError("Google Sign-In is not configured on this server.")
        try:
            claims = google_id_token.verify_oauth2_token(
                id_token_str, google_requests.Request(), settings.GOOGLE_CLIENT_ID
            )
        except ValueError as e:
            raise AuthError(f"Invalid Google token: {e}")

        google_id = claims["sub"]
        email = claims.get("email")
        full_name = claims.get("name")
        if not email:
            raise AuthError("Google account has no email on file.")

        user = self.user_repo.get_by_google_id(google_id)
        if not user:
            user = self.user_repo.get_by_email(email)
            if user:
                user = self.user_repo.update(user, {"google_id": google_id})
            else:
                user = self.user_repo.create(User(email=email, full_name=full_name, google_id=google_id))
                logger.info("New user registered via Google: %s", email)

        if not user.is_active:
            raise AuthError("This account is disabled.")
        return user

    def issue_tokens(self, user: User) -> Token:
        return Token(
            access_token=create_access_token(subject=str(user.id)),
            refresh_token=create_refresh_token(subject=str(user.id)),
        )

    def refresh(self, refresh_token: str) -> Token:
        payload = decode_token(refresh_token)
        if not payload or payload.get("type") != "refresh":
            raise AuthError("Invalid or expired refresh token.")
        user = self.user_repo.get(uuid.UUID(payload["sub"]))
        if not user or not user.is_active:
            raise AuthError("User not found or inactive.")
        return self.issue_tokens(user)

    def update_profile(self, user: User, payload: ProfileUpdate) -> User:
        return self.user_repo.update(user, payload.model_dump(exclude_unset=True))

    def change_password(self, user: User, payload: PasswordChange) -> None:
        if not user.hashed_password:
            raise AuthError("This account signed up via Google and has no password to change. Set one isn't supported yet.")
        if not verify_password(payload.current_password, user.hashed_password):
            raise AuthError("Current password is incorrect.")
        user.hashed_password = hash_password(payload.new_password)
        self.user_repo.db.commit()
        logger.info("Password changed for user %s", user.email)
