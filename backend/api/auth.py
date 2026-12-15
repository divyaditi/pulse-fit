"""Authentication dependencies and test-safe token utilities."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from typing import Annotated, Any

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import (
    AliasChoices,
    BaseModel,
    Field,
    ValidationError,
    field_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict

from api.errors import authentication_error, unavailable_error
from api.policy import IdentityType, Principal, StaffRole

CLIENT_SELECTED_ACCESS_FIELDS = frozenset(
    {
        "client_scope",
        "client_scopes",
        "scope",
        "scopes",
        "selected_branch_id",
        "selected_role",
    },
)

bearer_scheme = HTTPBearer(auto_error=False)
BearerCredentials = Annotated[
    HTTPAuthorizationCredentials | None,
    Depends(bearer_scheme),
]


class AuthSettings(BaseSettings):
    """Authentication settings sourced from the environment."""

    model_config = SettingsConfigDict(
        env_prefix="AUTH_",
        extra="ignore",
        populate_by_name=True,
    )

    app_env: str = Field(
        default="development",
        validation_alias=AliasChoices("APP_ENV", "AUTH_APP_ENV"),
    )
    issuer: str = Field(default="pulse-fit-local")
    audience: str = Field(default="pulse-fit-api")
    max_token_age_seconds: int = Field(default=3600, ge=60, le=86400)
    signing_secret: str | None = Field(default=None)

    @property
    def production(self) -> bool:
        """Return whether production protections are required."""

        return self.app_env.lower() == "production"

    @property
    def effective_secret(self) -> str | None:
        """Return a usable signing secret for local development only."""

        if self.signing_secret:
            return self.signing_secret
        if self.production:
            return None
        return "pulse-fit-local-development-secret"


class TokenPayload(BaseModel):
    """Validated managed-identity token payload.

    Tokens carry identity bindings only. Authorization grants are resolved
    by server-side policy dependencies when protected resources are used.
    """

    sub: str = Field(min_length=1)
    iss: str = Field(min_length=1)
    aud: str = Field(min_length=1)
    iat: int
    exp: int
    identity_type: IdentityType
    member_id: str | None = None
    staff_role: StaffRole | None = None
    staff_id: str | None = None
    mfa_verified: bool = False

    @field_validator("staff_id")
    @classmethod
    def validate_staff_binding(
        cls,
        staff_id: str | None,
        info: Any,
    ) -> str | None:
        """Require staff identity binding for staff principals."""

        staff_identity = info.data.get("identity_type") == IdentityType.STAFF
        if staff_identity and not staff_id:
            raise ValueError("staff identity binding is required")
        return staff_id


def get_auth_settings() -> AuthSettings:
    """Load validated auth settings from environment variables."""

    return AuthSettings()


AuthSettingsDep = Annotated[AuthSettings, Depends(get_auth_settings)]


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(f"{value}{padding}".encode("ascii"))


def _sign(payload_segment: str, secret: str) -> str:
    signature = hmac.new(
        secret.encode("utf-8"),
        payload_segment.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return _b64url_encode(signature)


def create_signed_token(
    claims: dict[str, Any],
    *,
    settings: AuthSettings | None = None,
) -> str:
    """Create a local signed token for tests and local smoke checks."""

    resolved_settings = settings or get_auth_settings()
    secret = resolved_settings.effective_secret
    if secret is None:
        raise RuntimeError("AUTH_SIGNING_SECRET is required")
    payload = {
        "iss": resolved_settings.issuer,
        "aud": resolved_settings.audience,
        "iat": int(time.time()),
        "exp": int(time.time()) + 300,
        **claims,
    }
    payload_segment = _b64url_encode(
        json.dumps(payload, separators=(",", ":"), sort_keys=True).encode(
            "utf-8",
        ),
    )
    return f"v1.{payload_segment}.{_sign(payload_segment, secret)}"


def _decode_token(token: str, settings: AuthSettings) -> dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3 or parts[0] != "v1":
        raise authentication_error("Invalid bearer token")
    secret = settings.effective_secret
    if secret is None:
        raise unavailable_error("Authentication provider is not configured")
    payload_segment = parts[1]
    expected_signature = _sign(payload_segment, secret)
    if not hmac.compare_digest(expected_signature, parts[2]):
        raise authentication_error("Invalid bearer token")
    try:
        payload = json.loads(_b64url_decode(payload_segment))
    except (json.JSONDecodeError, ValueError) as exc:
        raise authentication_error("Invalid bearer token") from exc
    if not isinstance(payload, dict):
        raise authentication_error("Invalid bearer token")
    return payload


def _validate_payload(
    payload: dict[str, Any],
    settings: AuthSettings,
) -> TokenPayload:
    if CLIENT_SELECTED_ACCESS_FIELDS.intersection(payload):
        raise authentication_error("Client-selected access is not accepted")
    try:
        token_payload = TokenPayload.model_validate(payload)
    except ValidationError as exc:
        raise authentication_error("Invalid bearer token") from exc
    now = int(time.time())
    if token_payload.iss != settings.issuer:
        raise authentication_error("Invalid token issuer")
    if token_payload.aud != settings.audience:
        raise authentication_error("Invalid token audience")
    if token_payload.exp <= now:
        raise authentication_error("Expired bearer token")
    if token_payload.iat > now + 60:
        raise authentication_error("Invalid token lifetime")
    if now - token_payload.iat > settings.max_token_age_seconds:
        raise authentication_error("Invalid token lifetime")
    if (
        token_payload.identity_type == IdentityType.STAFF
        and (not token_payload.staff_id or not token_payload.mfa_verified)
    ):
        raise authentication_error("Staff MFA is required")
    if (
        token_payload.identity_type == IdentityType.MEMBER
        and not token_payload.member_id
    ):
        raise authentication_error("Member identity binding is required")
    return token_payload


async def get_current_principal(
    credentials: BearerCredentials,
    settings: AuthSettingsDep,
) -> Principal:
    """Authenticate the current request."""

    if credentials is None:
        raise authentication_error()
    payload = _decode_token(credentials.credentials, settings)
    token_payload = _validate_payload(payload, settings)
    return Principal(
        subject=token_payload.sub,
        identity_type=token_payload.identity_type,
        issuer=token_payload.iss,
        audience=token_payload.aud,
        member_id=token_payload.member_id,
        staff_role=token_payload.staff_role,
        staff_id=token_payload.staff_id,
        mfa_verified=token_payload.mfa_verified,
    )
