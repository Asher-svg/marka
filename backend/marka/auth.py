"""Small, dependency-free auth: PBKDF2 password hashes and HMAC-signed tokens."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .models import User

TOKEN_TTL = 60 * 60 * 12


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 240_000)
    return f"pbkdf2${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt, digest = stored.split("$")
    except ValueError:
        return False
    test = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 240_000)
    return hmac.compare_digest(test.hex(), digest)


def _sign(payload: bytes) -> str:
    return hmac.new(settings.secret.encode(), payload, hashlib.sha256).hexdigest()


def issue_token(user: User) -> str:
    body = base64.urlsafe_b64encode(json.dumps({"uid": user.id, "exp": int(time.time()) + TOKEN_TTL}).encode())
    return f"{body.decode()}.{_sign(body)}"


def read_token(token: str) -> int | None:
    try:
        body, sig = token.rsplit(".", 1)
    except ValueError:
        return None
    if not hmac.compare_digest(_sign(body.encode()), sig):
        return None
    data = json.loads(base64.urlsafe_b64decode(body))
    return data["uid"] if data["exp"] > time.time() else None


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    header = request.headers.get("authorization", "")
    token = header[7:] if header.lower().startswith("bearer ") else request.query_params.get("token", "")
    uid = read_token(token) if token else None
    user = db.get(User, uid) if uid else None
    if user is None:
        raise HTTPException(401, "Sign in to continue.")
    return user
