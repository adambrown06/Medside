"""Stateless HMAC-SHA256 signed session tokens for Student and Faculty portals."""

import base64
import hashlib
import hmac
import json
import time
from typing import Literal

from app.core.errors import Forbidden


class TokenPayload(dict):
    pass


def _b64encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64decode(text: str) -> bytes:
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + pad)


def issue_token(
    secret: str,
    *,
    role: Literal["student", "faculty"],
    sub: str,
    cohort: str = "",
    ttl_sec: int = 86400,
) -> str:
    payload = {
        "role": role,
        "sub": sub,
        "cohort": cohort,
        "exp": int(time.time()) + ttl_sec,
    }
    body = _b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    digest = hmac.new(secret.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest()
    return f"{body}.{_b64encode(digest)}"


def verify_token(secret: str, token: str, expected_role: Literal["student", "faculty"]) -> dict:
    parts = token.split(".")
    if len(parts) != 2:
        raise Forbidden("invalid session token")
    body, sig = parts
    expected_sig = _b64encode(
        hmac.new(secret.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest()
    )
    if not hmac.compare_digest(sig, expected_sig):
        raise Forbidden("invalid session signature")
    try:
        payload = json.loads(_b64decode(body).decode("utf-8"))
    except Exception as exc:
        raise Forbidden("malformed session token") from exc
    if payload.get("role") != expected_role:
        raise Forbidden(f"{expected_role} access required")
    if int(payload.get("exp", 0)) < int(time.time()):
        raise Forbidden("session expired")
    return payload
