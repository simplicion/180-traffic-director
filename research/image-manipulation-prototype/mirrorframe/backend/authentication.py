"""Owner accounts + sessions, read-only viewer tokens, and a small rate limiter.

Only SHA-256 hashes of session / viewer tokens are stored. Tokens are 256-bit random values,
so a fast hash is appropriate for them; passwords use salted scrypt.
"""
import hashlib
import hmac
import secrets
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request

from .database import Database


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_token() -> str:
    return secrets.token_urlsafe(32)


# ---- passwords -------------------------------------------------------------------------------
def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2 ** 14, r=8, p=1)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt_hex, digest_hex = stored.split("$")
        digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2 ** 14, r=8, p=1)
        return hmac.compare_digest(digest.hex(), digest_hex)
    except Exception:
        return False


# ---- owners ----------------------------------------------------------------------------------
class Auth:
    def __init__(self, db: Database, session_ttl: int):
        self.db = db
        self.session_ttl = session_ttl

    def register(self, username: str, password: str) -> None:
        with self.db.transaction() as c:
            if c.execute("SELECT 1 FROM users WHERE username = ?", (username,)).fetchone():
                raise HTTPException(409, "Username already exists")
            c.execute("INSERT INTO users (username, password_hash, created_at) VALUES (?,?,?)",
                      (username, hash_password(password), now_iso()))

    def login(self, username: str, password: str) -> str:
        with self.db.connect() as c:
            row = c.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
        # Verify even for unknown users so response time doesn't reveal which usernames exist.
        stored = row["password_hash"] if row else hash_password("x" * 8)
        ok = verify_password(password, stored)
        if not row or not ok:
            raise HTTPException(401, "Invalid username or password")
        token = new_token()
        expires = (datetime.now(timezone.utc) + timedelta(seconds=self.session_ttl)).isoformat()
        with self.db.transaction() as c:
            c.execute("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)",
                      (hash_token(token), row["id"], now_iso(), expires))
        return token

    def user_for_token(self, token: str | None):
        if not token:
            return None
        with self.db.connect() as c:
            row = c.execute(
                "SELECT u.id, u.username, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id "
                "WHERE s.token_hash = ?", (hash_token(token),)).fetchone()
        if not row or datetime.fromisoformat(row["expires_at"]) < datetime.now(timezone.utc):
            return None
        return {"id": row["id"], "username": row["username"]}

    def logout(self, token: str) -> None:
        with self.db.transaction() as c:
            c.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(token),))


def bearer_token(request: Request) -> str | None:
    header = request.headers.get("authorization", "")
    scheme, _, value = header.partition(" ")
    return value.strip() if scheme.lower() == "bearer" and value.strip() else None


# ---- viewer tokens ---------------------------------------------------------------------------
class ViewerTokens:
    """Read-only, per-frame, revocable."""

    def __init__(self, db: Database):
        self.db = db

    def issue(self, conn, frame_id: str, expires_at: str | None = None) -> str:
        token = new_token()
        conn.execute("INSERT INTO viewer_tokens (frame_id, token_hash, created_at, expires_at) VALUES (?,?,?,?)",
                     (frame_id, hash_token(token), now_iso(), expires_at))
        return token

    def is_valid(self, frame_id: str, token: str | None) -> bool:
        """True only if the token belongs to *this* frame, isn't revoked/expired, and the frame is active."""
        if not token:
            return False
        with self.db.connect() as c:
            row = c.execute(
                "SELECT t.revoked, t.expires_at, f.status FROM viewer_tokens t JOIN frames f ON f.frame_id = t.frame_id "
                "WHERE t.frame_id = ? AND t.token_hash = ?", (frame_id, hash_token(token))).fetchone()
        if not row or row["revoked"] or row["status"] != "active":
            return False
        if row["expires_at"] and datetime.fromisoformat(row["expires_at"]) < datetime.now(timezone.utc):
            return False
        return True

    def revoke_all(self, conn, frame_id: str) -> None:
        conn.execute("UPDATE viewer_tokens SET revoked = 1 WHERE frame_id = ?", (frame_id,))


# ---- rate limiting ---------------------------------------------------------------------------
class RateLimiter:
    """Sliding window, in memory, per (bucket, client). Swap for Redis when scaling out."""

    def __init__(self):
        self._hits = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, bucket: str, client: str, limit: int, window: int, record: bool = True) -> None:
        """Raise 429 if the client is over the limit; otherwise (optionally) count this request."""
        now = time.monotonic()
        with self._lock:
            q = self._hits[(bucket, client)]
            while q and now - q[0] > window:
                q.popleft()
            if len(q) >= limit:
                raise HTTPException(429, "Too many requests, slow down",
                                    headers={"Retry-After": str(window)})
            if record:
                q.append(now)

    def record(self, bucket: str, client: str) -> None:
        with self._lock:
            self._hits[(bucket, client)].append(time.monotonic())
