"""WebSocket fan-out, keyed by Frame ID.

`publish()` is the only method the rest of the app uses to notify viewers. Today it delivers to
connections held by *this* process. To run several server instances, publish to Redis Pub/Sub
channel `mf:<frame_id>` here and have every instance's subscriber call `deliver()` — nothing else
in the app has to change.
"""
import asyncio
import json
import logging
from collections import defaultdict

from fastapi import WebSocket

log = logging.getLogger("mirrorframe.ws")
SEND_TIMEOUT = 5.0


class ConnectionManager:
    def __init__(self):
        self._by_frame: dict[str, set[WebSocket]] = defaultdict(set)

    def register(self, frame_id: str, ws: WebSocket) -> None:
        self._by_frame[frame_id].add(ws)

    def unregister(self, frame_id: str, ws: WebSocket) -> None:
        conns = self._by_frame.get(frame_id)
        if conns:
            conns.discard(ws)
            if not conns:
                del self._by_frame[frame_id]

    def count(self, frame_id: str) -> int:
        return len(self._by_frame.get(frame_id, ()))

    async def publish(self, frame_id: str, payload: dict) -> int:
        """Entry point for notifications (Redis seam, see module docstring)."""
        return await self.deliver(frame_id, payload)

    async def deliver(self, frame_id: str, payload: dict) -> int:
        """Send to every subscriber of this frame; drop the ones that fail. Returns delivered count."""
        targets = list(self._by_frame.get(frame_id, ()))
        text = json.dumps(payload)

        async def send(ws: WebSocket) -> bool:
            try:
                await asyncio.wait_for(ws.send_text(text), SEND_TIMEOUT)
                return True
            except Exception as exc:          # dead / slow peer: drop it, keep the others
                log.warning("dropping websocket for %s: %r", frame_id, exc)
                self.unregister(frame_id, ws)
                return False

        results = await asyncio.gather(*(send(ws) for ws in targets))
        return sum(results)

    async def close_frame(self, frame_id: str, code: int = 4403, event: dict | None = None) -> None:
        """Tell subscribers (optionally) then close them, e.g. after the owner revokes the frame."""
        if event:
            await self.deliver(frame_id, event)
        for ws in list(self._by_frame.get(frame_id, ())):
            try:
                await ws.close(code=code)
            except Exception:
                pass
            self.unregister(frame_id, ws)
