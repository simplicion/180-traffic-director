"""MIRRORFRAME FastAPI application.   Run:  uvicorn backend.main:app   (from the mirrorframe/ folder)"""
import asyncio
import json
import logging

from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles

from .authentication import Auth, RateLimiter, ViewerTokens, bearer_token
from .config import Settings
from .database import Database
from .frame_service import FrameService
from .models import Credentials, FrameCreated, FrameSummary, LoginResponse, Manifest
from .websocket_manager import ConnectionManager

log = logging.getLogger("mirrorframe")

CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; "
       "connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")

WS_AUTH_TIMEOUT = 10  # seconds a new socket has to present its token
WS_CLOSE_UNAUTHORIZED = 4401
WS_CLOSE_REVOKED = 4403
WS_CLOSE_RATE_LIMITED = 4429


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    settings.frames_dir.mkdir(parents=True, exist_ok=True)

    db = Database(settings.db_path)
    auth = Auth(db, settings.session_ttl_seconds)
    tokens = ViewerTokens(db)
    frames = FrameService(db, settings, tokens)
    manager = ConnectionManager()
    limiter = RateLimiter()

    app = FastAPI(title="MIRRORFRAME", version="1.0.0")
    app.state.settings, app.state.db, app.state.manager = settings, db, manager

    if settings.cors_origins:
        app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins),
                           allow_methods=["GET", "POST", "DELETE"], allow_headers=["Authorization", "Content-Type"])

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        if not request.url.path.startswith("/api/"):
            response.headers.setdefault("Content-Security-Policy", CSP)
        return response

    # ---- dependencies ------------------------------------------------------------------------
    def client_ip(request: Request) -> str:
        return request.client.host if request.client else "unknown"

    def owner(request: Request) -> dict:
        user = auth.user_for_token(bearer_token(request))
        if not user:
            raise HTTPException(401, "Owner authentication required", headers={"WWW-Authenticate": "Bearer"})
        return user

    def viewer_or_owner(frame_id: str, request: Request) -> None:
        """Read access: a valid viewer token for THIS frame, or the frame's owner."""
        token = bearer_token(request)
        if tokens.is_valid(frame_id, token):
            return
        user = auth.user_for_token(token)
        if user:
            row = frames.get_frame(frame_id)
            if row["owner_id"] == user["id"] and row["status"] == "active":
                return
        raise HTTPException(401, "Valid viewer token required", headers={"WWW-Authenticate": "Bearer"})

    async def read_upload(file: UploadFile) -> bytes:
        data = bytearray()
        while chunk := await file.read(256 * 1024):
            data += chunk
            if len(data) > settings.max_upload_bytes:
                raise HTTPException(413, "File too large")
        return bytes(data)

    # ---- auth --------------------------------------------------------------------------------
    @app.post("/api/auth/register", status_code=201)
    def register(body: Credentials, request: Request):
        if not settings.allow_registration:
            raise HTTPException(403, "Registration is disabled")
        limiter.check("auth", client_ip(request), *settings.rate_login)
        auth.register(body.username, body.password)
        return {"ok": True}

    @app.post("/api/auth/login", response_model=LoginResponse)
    def login(body: Credentials, request: Request):
        limiter.check("auth", client_ip(request), *settings.rate_login)
        return {"token": auth.login(body.username, body.password), "username": body.username}

    @app.post("/api/auth/logout")
    def logout(request: Request, user=Depends(owner)):
        auth.logout(bearer_token(request))
        return {"ok": True}

    @app.get("/api/auth/me")
    def me(user=Depends(owner)):
        return user

    # ---- frames ------------------------------------------------------------------------------
    @app.post("/api/frames", response_model=FrameCreated, status_code=201)
    async def create_frame(request: Request, file: UploadFile = File(...), user=Depends(owner)):
        limiter.check("upload", client_ip(request), *settings.rate_upload)
        raw = await read_upload(file)
        return await run_in_threadpool(frames.create_frame, user["id"], raw)

    @app.get("/api/frames", response_model=list[FrameSummary])
    def list_frames(user=Depends(owner)):
        return frames.list_frames(user["id"])

    @app.get("/api/frames/{frame_id}/svg")
    def download_svg(frame_id: str, user=Depends(owner)):
        frames.owned_frame(frame_id, user["id"])
        path = frames.svg_path(frame_id)
        if not path.exists():
            raise HTTPException(404, "SVG not found")
        return FileResponse(path, media_type="image/svg+xml", filename=f"{frame_id}.svg")

    @app.get("/api/frames/{frame_id}/manifest", response_model=Manifest)
    def manifest(frame_id: str, request: Request):
        viewer_or_owner(frame_id, request)
        return frames.manifest(frame_id)

    @app.get("/api/frames/{frame_id}/content/{version}")
    def content(frame_id: str, version: int, request: Request):
        viewer_or_owner(frame_id, request)
        path, digest = frames.image_file(frame_id, version)
        return FileResponse(path, media_type="image/png", headers={
            "Cache-Control": "private, max-age=31536000, immutable",  # versions never change
            "ETag": f'"{digest}"'})

    @app.post("/api/frames/{frame_id}/upload", status_code=202)
    async def upload_replacement(frame_id: str, request: Request, file: UploadFile = File(...),
                                 user=Depends(owner)):
        limiter.check("upload", client_ip(request), *settings.rate_upload)
        raw = await read_upload(file)
        return await run_in_threadpool(frames.stage_replacement, frame_id, user["id"], raw)

    @app.get("/api/frames/{frame_id}/pending")
    def pending(frame_id: str, user=Depends(owner)):
        return FileResponse(frames.pending_file(frame_id, user["id"]), media_type="image/png",
                            headers={"Cache-Control": "no-store"})

    @app.delete("/api/frames/{frame_id}/pending")
    def discard_pending(frame_id: str, user=Depends(owner)):
        frames.discard_pending(frame_id, user["id"])
        return {"ok": True}

    @app.post("/api/frames/{frame_id}/approve")
    async def approve(frame_id: str, user=Depends(owner)):
        event = await run_in_threadpool(frames.approve, frame_id, user["id"])
        delivered = await manager.publish(frame_id, event)
        return {**event, "notified_viewers": delivered}

    @app.post("/api/frames/{frame_id}/revoke")
    async def revoke(frame_id: str, user=Depends(owner)):
        await run_in_threadpool(frames.revoke, frame_id, user["id"])
        await manager.close_frame(frame_id, WS_CLOSE_REVOKED, {"event": "revoked", "frame_id": frame_id})
        return {"frame_id": frame_id, "status": "revoked"}

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    # ---- websocket ---------------------------------------------------------------------------
    @app.websocket("/ws/frames/{frame_id}")
    async def ws_frame(ws: WebSocket, frame_id: str):
        """Handshake: connect, then first message must be {"type":"auth","token":"<viewer token>"}.
        The token travels in the message body, never in the URL (URLs end up in logs)."""
        await ws.accept()
        ip = ws.client.host if ws.client else "unknown"
        try:
            limiter.check("ws-fail", ip, 30, 60, record=False)   # too many bad handshakes recently?
        except HTTPException:
            await ws.close(code=WS_CLOSE_RATE_LIMITED)
            return
        try:
            raw = await asyncio.wait_for(ws.receive_text(), WS_AUTH_TIMEOUT)
            msg = json.loads(raw)
            token = msg.get("token") if isinstance(msg, dict) and msg.get("type") == "auth" else None
        except (asyncio.TimeoutError, ValueError, WebSocketDisconnect, RuntimeError):
            token = None
        valid = isinstance(token, str) and await run_in_threadpool(tokens.is_valid, frame_id, token)
        if not valid:
            limiter.record("ws-fail", ip)
            await ws.close(code=WS_CLOSE_UNAUTHORIZED)
            return

        manager.register(frame_id, ws)
        try:
            current = await run_in_threadpool(frames.manifest, frame_id)
            await ws.send_text(json.dumps({"event": "subscribed", "frame_id": frame_id,
                                           "version": current["version"]}))
            while True:
                text = await ws.receive_text()
                try:
                    if json.loads(text).get("type") == "ping":
                        await ws.send_text('{"event":"pong"}')
                except (ValueError, AttributeError):
                    pass
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            manager.unregister(frame_id, ws)

    # ---- pages -------------------------------------------------------------------------------
    @app.get("/", include_in_schema=False)
    def index():
        return RedirectResponse("/dashboard")

    @app.get("/dashboard", include_in_schema=False)
    def dashboard():
        return FileResponse(settings.frontend_dir / "dashboard.html")

    @app.get("/viewer", include_in_schema=False)
    def viewer():
        return FileResponse(settings.frontend_dir / "viewer.html")

    app.mount("/static", StaticFiles(directory=settings.frontend_dir), name="static")
    return app


def __getattr__(name):
    """Lazy `app` so `uvicorn backend.main:app` works without importing the module creating files."""
    if name == "app":
        global _app
        if _app is None:
            _app = create_app()
        return _app
    raise AttributeError(name)


_app = None
