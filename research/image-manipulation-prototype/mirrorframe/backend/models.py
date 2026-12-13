"""Request / response schemas."""
from pydantic import BaseModel, Field


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=64, pattern=r"^[A-Za-z0-9_.@+-]+$")
    password: str = Field(min_length=8, max_length=256)


class LoginResponse(BaseModel):
    token: str
    username: str


class FrameCreated(BaseModel):
    frame_id: str
    version: int
    svg_download_url: str


class FrameSummary(BaseModel):
    frame_id: str
    version: int
    status: str
    created_at: str
    updated_at: str
    has_pending: bool


class Manifest(BaseModel):
    frame_id: str
    version: int
    image_url: str
    sha256: str


class ImageUpdateEvent(BaseModel):
    """Pushed over the WebSocket. It only *announces* a version; the image is fetched over HTTPS."""
    event: str = "image_updated"
    frame_id: str
    version: int
    image_url: str
    sha256: str
