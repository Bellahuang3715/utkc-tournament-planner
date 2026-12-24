from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import PlainTextResponse
from starlette import status

from project.config import Environment, config, environment
from project.database import database
from project.models.metrics import get_request_metrics

router = APIRouter()


def _metrics_allowed(authorization: str | None, metrics_token_header: str | None) -> bool:
    if environment is not Environment.PRODUCTION:
        return True
    expected = (config.metrics_token or "").strip()
    if not expected:
        return False
    bearer = ""
    if authorization and authorization.startswith("Bearer "):
        bearer = authorization.split("Bearer ", 1)[1].strip()
    provided = (metrics_token_header or bearer).strip()
    return provided == expected


@router.get("/metrics", response_class=PlainTextResponse)
async def get_metrics(
    authorization: str | None = Header(default=None),
    x_metrics_token: str | None = Header(default=None),
) -> PlainTextResponse:
    if not _metrics_allowed(authorization, x_metrics_token):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return PlainTextResponse(get_request_metrics().to_prometheus())


@router.get("/ping", summary="Healthcheck ping")
async def ping() -> str:
    return "ping"


@router.get("/health", summary="Readiness check")
async def health() -> dict[str, str]:
    await database.fetch_val("SELECT 1")
    return {"status": "ok"}
