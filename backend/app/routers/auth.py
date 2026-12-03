"""Authentication router for FastAPI.

Provides a ``POST /auth/login`` endpoint that validates a username/password
pair against the ``users`` table and returns a JWT access token.
"""

from datetime import datetime, timedelta
import random
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import models, auth, dependencies, schemas
from ..email_service import send_password_reset_code

router = APIRouter(prefix="/auth", tags=["auth"])

# In-memory store for 6-digit password reset codes: { email: { "code": str, "expires_at": datetime } }
_reset_codes: dict[str, dict] = {}


class LoginForm(BaseModel):
    username: str
    password: str


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(user_in: schemas.UserCreate, db: Session = Depends(dependencies.get_db)):
    """Register a new customer account."""
    clean_username = user_in.username.strip()
    clean_email = user_in.email.strip().lower()

    if not clean_username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username cannot be empty",
        )

    if not clean_email or "@" not in clean_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid email address is required",
        )

    # Check for username duplicate
    stmt = models.users.select().where(models.users.c.username == clean_username)
    existing_user = db.execute(stmt).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered. Please choose another username.",
        )

    # Check for email duplicate
    stmt_email = models.users.select().where(models.users.c.email == clean_email)
    existing_email = db.execute(stmt_email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address already registered. Please sign in or use another email.",
        )

    hashed_pwd = auth.get_password_hash(user_in.password)
    ins_stmt = (
        models.users.insert()
        .values(
            username=clean_username,
            email=clean_email,
            hashed_password=hashed_pwd,
            role="customer",
        )
        .returning(models.users.c.id, models.users.c.username, models.users.c.email, models.users.c.role)
    )
    result = db.execute(ins_stmt)
    db.commit()
    new_user = result.first()

    access_token = auth.create_access_token(
        {"sub": new_user.username, "role": new_user.role}
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "username": new_user.username,
        "email": new_user.email,
        "role": new_user.role,
        "message": "User registered successfully",
    }


@router.post("/login")
def login(form: LoginForm, db: Session = Depends(dependencies.get_db)):
    identifier = form.username.strip()

    # If an email address was entered (contains '@'), only allow customers to login by email
    if "@" in identifier:
        stmt = models.users.select().where(
            models.users.c.email == identifier.lower(),
            models.users.c.role == "customer",
        )
    else:
        # Otherwise, authenticate by username (allowed for both staff and customers)
        stmt = models.users.select().where(models.users.c.username == identifier)

    user_row = db.execute(stmt).first()
    if not user_row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    if not auth.verify_password(form.password, user_row.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    access_token = auth.create_access_token({"sub": user_row.username, "role": user_row.role})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "username": user_row.username,
        "role": user_row.role,
    }


def _find_user_by_identifier(db: Session, identifier: str):
    clean = identifier.strip()
    if "@" in clean:
        stmt = models.users.select().where(models.users.c.email == clean.lower())
    else:
        stmt = models.users.select().where(models.users.c.username == clean)
    return db.execute(stmt).first()


def _mask_email_ending(email: str) -> str:
    local, _, domain = email.partition("@")
    if len(local) > 4:
        masked_prefix = "*" * (len(local) - 4)
        ending = local[-4:]
        return f"{masked_prefix}{ending}@{domain}"
    return f"{local}@{domain}"


@router.post("/forgot-password")
def forgot_password(payload: schemas.ForgotPasswordRequest, db: Session = Depends(dependencies.get_db)):
    """Generate a 6-digit verification code and send it to the user's registered email."""
    user_row = _find_user_by_identifier(db, payload.identifier)
    if not user_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found with that username or email.",
        )

    if not user_row.email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This account does not have a registered email address.",
        )

    target_email = user_row.email.strip().lower()
    code = f"{random.randint(100000, 999999)}"
    _reset_codes[target_email] = {
        "code": code,
        "expires_at": datetime.utcnow() + timedelta(minutes=10),
    }

    send_password_reset_code(target_email, user_row.username, code)

    return {
        "status": "success",
        "masked_email": _mask_email_ending(target_email),
        "message": "A 6-digit verification code has been sent to your registered email.",
    }


@router.post("/reset-password")
def reset_password(payload: schemas.ResetPasswordRequest, db: Session = Depends(dependencies.get_db)):
    """Verify the 6-digit code and update the user's password."""
    user_row = _find_user_by_identifier(db, payload.identifier)
    if not user_row or not user_row.email:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )

    target_email = user_row.email.strip().lower()
    record = _reset_codes.get(target_email)

    if not record or record["code"] != payload.code.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid verification code.",
        )

    if datetime.utcnow() > record["expires_at"]:
        _reset_codes.pop(target_email, None)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Please request a new one.",
        )

    new_hashed = auth.get_password_hash(payload.new_password)
    upd_stmt = (
        models.users.update()
        .where(models.users.c.id == user_row.id)
        .values(hashed_password=new_hashed)
    )
    db.execute(upd_stmt)
    db.commit()

    # Clear used code
    _reset_codes.pop(target_email, None)

    return {
        "status": "success",
        "message": "Password updated successfully! You can now sign in with your new password.",
    }

