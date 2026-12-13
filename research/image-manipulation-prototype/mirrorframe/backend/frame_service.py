"""Frame lifecycle: create, stage a replacement, approve (new immutable version), revoke."""
import os
import secrets
import shutil
from pathlib import Path

from fastapi import HTTPException

from .authentication import ViewerTokens, now_iso
from .config import Settings
from .database import Database
from .image_service import ImageRejected, normalise_to_png, sha256_hex
from .svg_generator import build_frame_svg


def _image_url(frame_id: str, version: int) -> str:
    return f"/api/frames/{frame_id}/content/{version}"


class FrameService:
    def __init__(self, db: Database, settings: Settings, tokens: ViewerTokens):
        self.db = db
        self.settings = settings
        self.tokens = tokens

    # ---- paths -------------------------------------------------------------------------------
    def frame_dir(self, frame_id: str) -> Path:
        return self.settings.frames_dir / frame_id

    def version_path(self, frame_id: str, version: int) -> Path:
        return self.frame_dir(frame_id) / f"v{version}.png"

    def svg_path(self, frame_id: str) -> Path:
        return self.frame_dir(frame_id) / f"{frame_id}.svg"

    def pending_path(self, frame_id: str) -> Path:
        return self.frame_dir(frame_id) / "pending.png"

    # ---- helpers -----------------------------------------------------------------------------
    def _png(self, raw: bytes):
        try:
            return normalise_to_png(raw, self.settings)
        except ImageRejected as exc:
            raise HTTPException(400, str(exc)) from exc

    def get_frame(self, frame_id: str):
        with self.db.connect() as c:
            row = c.execute("SELECT * FROM frames WHERE frame_id = ?", (frame_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Frame not found")
        return row

    def owned_frame(self, frame_id: str, owner_id: int):
        """404 (not 403) for other people's frames so ids can't be probed."""
        row = self.get_frame(frame_id)
        if row["owner_id"] != owner_id:
            raise HTTPException(404, "Frame not found")
        return row

    # ---- create ------------------------------------------------------------------------------
    def create_frame(self, owner_id: int, raw: bytes) -> dict:
        png, width, height = self._png(raw)
        digest = sha256_hex(png)
        ts = now_iso()
        frame_dir = None
        try:
            with self.db.transaction() as c:
                placeholder = "tmp-" + secrets.token_hex(8)
                cur = c.execute(
                    "INSERT INTO frames (frame_id, owner_id, current_version, created_at, updated_at, status) "
                    "VALUES (?,?,1,?,?,'active')", (placeholder, owner_id, ts, ts))
                frame_id = f"MF-{cur.lastrowid:06d}"
                c.execute("UPDATE frames SET frame_id = ? WHERE seq = ?", (frame_id, cur.lastrowid))

                frame_dir = self.frame_dir(frame_id)
                frame_dir.mkdir(parents=True, exist_ok=False)
                path = self.version_path(frame_id, 1)
                path.write_bytes(png)
                c.execute("INSERT INTO frame_images (frame_id, version, file_path, sha256_hash, created_at) "
                          "VALUES (?,?,?,?,?)", (frame_id, 1, str(path), digest, ts))

                token = self.tokens.issue(c, frame_id)
                svg = build_frame_svg(frame_id=frame_id, version=1,
                                      viewer_url=f"{self.settings.public_url}/viewer",
                                      access_token=token, png_bytes=png, width=width, height=height)
                self.svg_path(frame_id).write_bytes(svg)
        except BaseException:
            if frame_dir and frame_dir.exists():
                shutil.rmtree(frame_dir, ignore_errors=True)
            raise
        return {"frame_id": frame_id, "version": 1, "svg_download_url": f"/api/frames/{frame_id}/svg"}

    # ---- read --------------------------------------------------------------------------------
    def list_frames(self, owner_id: int) -> list[dict]:
        with self.db.connect() as c:
            rows = c.execute(
                "SELECT f.*, (SELECT 1 FROM pending_images p WHERE p.frame_id = f.frame_id) AS has_pending "
                "FROM frames f WHERE owner_id = ? ORDER BY seq", (owner_id,)).fetchall()
        return [{"frame_id": r["frame_id"], "version": r["current_version"], "status": r["status"],
                 "created_at": r["created_at"], "updated_at": r["updated_at"],
                 "has_pending": bool(r["has_pending"])} for r in rows]

    def manifest(self, frame_id: str) -> dict:
        with self.db.connect() as c:
            row = c.execute(
                "SELECT f.current_version AS v, i.sha256_hash AS h FROM frames f JOIN frame_images i "
                "ON i.frame_id = f.frame_id AND i.version = f.current_version WHERE f.frame_id = ?",
                (frame_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Frame not found")
        return {"frame_id": frame_id, "version": row["v"], "image_url": _image_url(frame_id, row["v"]),
                "sha256": row["h"]}

    def image_file(self, frame_id: str, version: int) -> tuple[Path, str]:
        """Only *approved* versions (<= current) are ever served; pending uploads are never reachable here."""
        with self.db.connect() as c:
            row = c.execute(
                "SELECT i.file_path, i.sha256_hash FROM frame_images i JOIN frames f ON f.frame_id = i.frame_id "
                "WHERE i.frame_id = ? AND i.version = ? AND i.version <= f.current_version",
                (frame_id, version)).fetchone()
        if not row or not os.path.exists(row["file_path"]):
            raise HTTPException(404, "Image version not found")
        return Path(row["file_path"]), row["sha256_hash"]

    # ---- replace -----------------------------------------------------------------------------
    def stage_replacement(self, frame_id: str, owner_id: int, raw: bytes) -> dict:
        frame = self.owned_frame(frame_id, owner_id)
        if frame["status"] != "active":
            raise HTTPException(409, "Frame is revoked")
        png, _, _ = self._png(raw)
        digest = sha256_hex(png)
        with self.db.transaction() as c:
            self.pending_path(frame_id).write_bytes(png)
            c.execute("INSERT INTO pending_images (frame_id, file_path, sha256_hash, created_at) VALUES (?,?,?,?) "
                      "ON CONFLICT(frame_id) DO UPDATE SET file_path=excluded.file_path, "
                      "sha256_hash=excluded.sha256_hash, created_at=excluded.created_at",
                      (frame_id, str(self.pending_path(frame_id)), digest, now_iso()))
        return {"frame_id": frame_id, "status": "pending", "sha256": digest,
                "preview_url": f"/api/frames/{frame_id}/pending"}

    def pending_file(self, frame_id: str, owner_id: int) -> Path:
        self.owned_frame(frame_id, owner_id)
        with self.db.connect() as c:
            row = c.execute("SELECT file_path FROM pending_images WHERE frame_id = ?", (frame_id,)).fetchone()
        if not row or not os.path.exists(row["file_path"]):
            raise HTTPException(404, "No pending image")
        return Path(row["file_path"])

    def discard_pending(self, frame_id: str, owner_id: int) -> None:
        self.owned_frame(frame_id, owner_id)
        with self.db.transaction() as c:
            c.execute("DELETE FROM pending_images WHERE frame_id = ?", (frame_id,))
        self.pending_path(frame_id).unlink(missing_ok=True)

    def approve(self, frame_id: str, owner_id: int) -> dict:
        """Promote the pending image to a new immutable version. Returns the event to broadcast."""
        self.owned_frame(frame_id, owner_id)
        with self.db.transaction() as c:           # serialises concurrent approvals
            frame = c.execute("SELECT * FROM frames WHERE frame_id = ?", (frame_id,)).fetchone()
            if frame["status"] != "active":
                raise HTTPException(409, "Frame is revoked")
            pend = c.execute("SELECT * FROM pending_images WHERE frame_id = ?", (frame_id,)).fetchone()
            if not pend or not os.path.exists(pend["file_path"]):
                raise HTTPException(409, "No pending image to approve")

            # Re-validate what is on disk (full decode + re-encode); the hash we publish is of the
            # exact bytes written as the new version.
            png, _, _ = self._png(Path(pend["file_path"]).read_bytes())
            digest = sha256_hex(png)

            version = frame["current_version"] + 1
            target = self.version_path(frame_id, version)
            if target.exists():                    # versions are immutable: refuse to overwrite
                raise HTTPException(500, "Version file already exists")
            target.write_bytes(png)
            ts = now_iso()
            c.execute("INSERT INTO frame_images (frame_id, version, file_path, sha256_hash, created_at) "
                      "VALUES (?,?,?,?,?)", (frame_id, version, str(target), digest, ts))
            c.execute("UPDATE frames SET current_version = ?, updated_at = ? WHERE frame_id = ?",
                      (version, ts, frame_id))
            c.execute("DELETE FROM pending_images WHERE frame_id = ?", (frame_id,))
        Path(pend["file_path"]).unlink(missing_ok=True)
        return {"event": "image_updated", "frame_id": frame_id, "version": version,
                "image_url": _image_url(frame_id, version), "sha256": digest}

    # ---- revoke ------------------------------------------------------------------------------
    def revoke(self, frame_id: str, owner_id: int) -> None:
        self.owned_frame(frame_id, owner_id)
        with self.db.transaction() as c:
            c.execute("UPDATE frames SET status = 'revoked', updated_at = ? WHERE frame_id = ?",
                      (now_iso(), frame_id))
            self.tokens.revoke_all(c, frame_id)
