"""FastAPI application entrypoint."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI
from pydantic import BaseModel, Field

from api.auth import get_current_principal
from api.errors import ErrorBody, register_error_handlers
from api.policy import Principal


class HealthResponse(BaseModel):
    """Health response payload."""

    status: str = Field(pattern="^ok$")


class PrincipalResponse(BaseModel):
    """Safe principal echo for authenticated smoke checks."""

    subject: str
    identity_type: str
    role: str | None = None


error_responses = {
    401: {"model": ErrorBody, "description": "Authentication failed"},
    403: {"model": ErrorBody, "description": "Access denied"},
    404: {"model": ErrorBody, "description": "Not found or denied"},
    409: {"model": ErrorBody, "description": "State conflict"},
    422: {"model": ErrorBody, "description": "Invalid input"},
    503: {"model": ErrorBody, "description": "Service unavailable"},
}

app = FastAPI(
    title="Pulse Fit API",
    version="0.1.0",
    docs_url="/docs",
    openapi_url="/openapi.json",
)
register_error_handlers(app)

v1_router = APIRouter(prefix="/v1", responses=error_responses)
CurrentPrincipal = Annotated[Principal, Depends(get_current_principal)]


@app.get(
    "/api/health",
    response_model=HealthResponse,
    summary="Health check",
    tags=["system"],
)
async def health() -> HealthResponse:
    """Return minimal service health."""

    return HealthResponse(status="ok")


@v1_router.get(
    "/auth/me",
    response_model=PrincipalResponse,
    summary="Current principal",
    tags=["auth"],
)
async def current_principal(
    principal: CurrentPrincipal,
) -> PrincipalResponse:
    """Return a safe subset of the authenticated principal."""

    role = (
        principal.staff_role.value
        if principal.staff_role
        else principal.identity_type.value
    )
    return PrincipalResponse(
        subject=principal.subject,
        identity_type=principal.identity_type.value,
        role=role,
    )


app.include_router(v1_router)
