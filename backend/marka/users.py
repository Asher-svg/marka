"""Manage teacher accounts.

    python -m marka.users set-password teacher@marka.test        # random password
    python -m marka.users set-password teacher@marka.test --ask  # type your own

A generated password is written to backend/data/teacher-password.txt
(readable only by you), never printed.
"""
from __future__ import annotations

import argparse
import getpass
import os
import secrets

from .auth import hash_password
from .config import settings
from .db import SessionLocal, init_db
from .models import User


def main() -> None:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sp = sub.add_parser("set-password")
    sp.add_argument("email")
    sp.add_argument("--ask", action="store_true", help="type the new password instead of generating one")
    args = ap.parse_args()
    init_db()
    with SessionLocal() as db:
        user = db.query(User).filter(User.email == args.email.strip().lower()).first()
        if user is None:
            raise SystemExit(f"No account for {args.email}")
        if args.ask:
            pw = getpass.getpass("New password: ")
            if len(pw) < 10 or pw != getpass.getpass("Again: "):
                raise SystemExit("Passwords must match and be at least 10 characters.")
        else:
            pw = secrets.token_urlsafe(12)
            path = settings.data_dir / "teacher-password.txt"
            path.write_text(f"{user.email}\n{pw}\n")
            os.chmod(path, 0o600)
            print(f"New password saved to {path}")
        user.password_hash = hash_password(pw)
        db.commit()
    print("Password changed.")


if __name__ == "__main__":
    main()
