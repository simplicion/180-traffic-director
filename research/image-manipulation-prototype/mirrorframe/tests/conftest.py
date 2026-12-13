import pytest
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.main import create_app


@pytest.fixture
def settings(tmp_path):
    return Settings(data_dir=tmp_path / "data", public_url="http://testserver",
                    rate_login=(1000, 60), rate_upload=(1000, 60))


@pytest.fixture
def client(settings):
    app = create_app(settings)
    with TestClient(app) as c:          # context manager keeps one event loop alive for websockets
        c.app_settings = settings
        yield c


def make_owner(client, username="alice", password="correct-horse-battery"):
    client.post("/api/auth/register", json={"username": username, "password": password})
    token = client.post("/api/auth/login", json={"username": username, "password": password}).json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def owner(client):
    return make_owner(client)


def files(data: bytes, name="img.png", ctype="image/png"):
    return {"file": (name, data, ctype)}
