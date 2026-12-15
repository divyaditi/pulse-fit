"""FastAPI application entrypoint."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI
from pydantic import AliasChoices, BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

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


class ApiSettings(BaseSettings):
    """API runtime settings sourced from the environment."""

    model_config = SettingsConfigDict(
        env_prefix="API_",
        extra="ignore",
        populate_by_name=True,
    )

    docs_enabled: bool = Field(
        default=False,
        validation_alias=AliasChoices("API_DOCS_ENABLED", "DOCS_ENABLED"),
    )

    @property
    def docs_url(self) -> str | None:
        """Return the documentation URL when explicitly enabled."""

        return "/docs" if self.docs_enabled else None

    @property
    def openapi_url(self) -> str | None:
        """Return the OpenAPI URL when explicitly enabled."""

        return "/openapi.json" if self.docs_enabled else None


error_responses = {
    401: {"model": ErrorBody, "description": "Authentication failed"},
    403: {"model": ErrorBody, "description": "Access denied"},
    404: {"model": ErrorBody, "description": "Not found or denied"},
    409: {"model": ErrorBody, "description": "State conflict"},
    422: {"model": ErrorBody, "description": "Invalid input"},
    503: {"model": ErrorBody, "description": "Service unavailable"},
}

v1_router = APIRouter(prefix="/v1", responses=error_responses)
CurrentPrincipal = Annotated[Principal, Depends(get_current_principal)]


def create_app(settings: ApiSettings | None = None) -> FastAPI:
    """Create the FastAPI application with environment-controlled docs."""

    api_settings = settings or ApiSettings()
    fastapi_app = FastAPI(
        title="Pulse Fit API",
        version="0.1.0",
        docs_url=api_settings.docs_url,
        openapi_url=api_settings.openapi_url,
        redoc_url=None,
    )
    register_error_handlers(fastapi_app)
    fastapi_app.include_router(system_router)
    fastapi_app.include_router(v1_router)
    return fastapi_app


system_router = APIRouter()


@system_router.get(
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


app = create_app()
