"""Small in-memory rate limiter for unauthenticated write endpoints."""

from collections import defaultdict, deque
from time import monotonic

from fastapi import HTTPException, Request
from starlette import status

from project.config import Environment, environment

_hits: dict[str, deque[float]] = defaultdict(deque)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",", 1)[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def enforce_rate_limit(request: Request, *, bucket: str, limit: int, window_seconds: int) -> None:
    if environment in {Environment.CI, Environment.DEVELOPMENT}:
        return

    now = monotonic()
    key = f"{bucket}:{_client_ip(request)}"
    window = _hits[key]
    cutoff = now - window_seconds
    while window and window[0] < cutoff:
        window.popleft()
    if len(window) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait and try again.",
        )
    window.append(now)
