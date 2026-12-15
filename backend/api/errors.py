"""Stable API error responses."""

from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from starlette import status


class ApiError(Exception):
    """Application exception with a stable public error code."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        *,
        expose_detail: bool = False,
        detail: dict[str, Any] | None = None,
    ) -> None:
        self.status_code = status_code
        self.code = code
        self.message = message
        self.expose_detail = expose_detail
        self.detail = detail or {}
        super().__init__(message)


class ErrorBody(BaseModel):
    """Public error response body."""

    code: str = Field(min_length=1)
    message: str = Field(min_length=1)
    detail: dict[str, Any] | None = None


def authentication_error(message: str = "Authentication required") -> ApiError:
    """Build a stable authentication failure."""

    return ApiError(
        status.HTTP_401_UNAUTHORIZED,
        "authentication_failed",
        message,
    )


def authorization_denied() -> ApiError:
    """Build an intentionally opaque authorization denial."""

    return ApiError(
        status.HTTP_404_NOT_FOUND,
        "not_found",
        "The requested resource was not found",
    )


def conflict_error(message: str = "State conflict") -> ApiError:
    """Build a stable state-conflict response."""

    return ApiError(status.HTTP_409_CONFLICT, "state_conflict", message)


def unavailable_error(message: str = "Service unavailable") -> ApiError:
    """Build a stable unavailable response."""

    return ApiError(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "unavailable",
        message,
    )


def register_error_handlers(app: FastAPI) -> None:
    """Attach stable exception handlers to the FastAPI app."""

    @app.exception_handler(ApiError)
    async def handle_api_error(
        _request: Request,
        exc: ApiError,
    ) -> JSONResponse:
        body = ErrorBody(
            code=exc.code,
            message=exc.message,
            detail=exc.detail if exc.expose_detail else None,
        )
        headers = {}
        if exc.status_code == status.HTTP_401_UNAUTHORIZED:
            headers["WWW-Authenticate"] = "Bearer"
        return JSONResponse(
            status_code=exc.status_code,
            content=body.model_dump(exclude_none=True),
            headers=headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        validation_detail = {"errors": exc.errors()}
        body = ErrorBody(
            code="invalid_input",
            message="Invalid input",
            detail=validation_detail,
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=body.model_dump(exclude_none=True),
        )
