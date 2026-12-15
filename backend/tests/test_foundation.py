"""Foundation tests for API health and auth boundaries."""

from __future__ import annotations

import secrets
import time
from unittest import TestCase

import pytest
from httpx import ASGITransport, AsyncClient

from api.auth import AuthSettings, create_signed_token, get_auth_settings
from api.main import app

TEST_SIGNING_KEY = secrets.token_urlsafe(32)


@pytest.mark.asyncio
async def test_health_and_openapi_are_exposed() -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-001
    AC-001 verifies /api/health and OpenAPI are available.
    """

    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        health_response = await client.get("/api/health")
        openapi_response = await client.get("/openapi.json")

    checks = TestCase()
    checks.assertEqual(health_response.status_code, 200)
    checks.assertEqual(health_response.json(), {"status": "ok"})
    checks.assertEqual(openapi_response.status_code, 200)
    checks.assertEqual(
        openapi_response.json()["info"]["title"],
        "Pulse Fit API",
    )


@pytest.mark.asyncio
async def test_invalid_credentials_are_denied() -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-001
    AC-002 verifies invalid credentials receive a 401 response.
    """

    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        response = await client.get(
            "/v1/auth/me",
            headers={"Authorization": "Bearer invalid"},
        )

    checks = TestCase()
    checks.assertEqual(response.status_code, 401)
    checks.assertEqual(response.json()["code"], "authentication_failed")


@pytest.mark.asyncio
async def test_client_selected_scopes_are_denied() -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-001
    AC-002 verifies client-selected scopes cannot elevate access.
    """

    settings = AuthSettings(
        issuer="pulse-fit-local",
        audience="pulse-fit-api",
        signing_secret=TEST_SIGNING_KEY,
    )
    token = create_signed_token(
        {
            "sub": "staff-1",
            "identity_type": "staff",
            "staff_id": "staff-1",
            "mfa_verified": True,
            "scope": "head_office",
            "iat": int(time.time()),
        },
        settings=settings,
    )
    app.dependency_overrides[get_auth_settings] = lambda: settings
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(
            transport=transport,
            base_url="http://testserver",
        ) as client:
            response = await client.get(
                "/v1/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )
    finally:
        app.dependency_overrides.clear()

    checks = TestCase()
    checks.assertEqual(response.status_code, 401)
    checks.assertEqual(response.json()["code"], "authentication_failed")
