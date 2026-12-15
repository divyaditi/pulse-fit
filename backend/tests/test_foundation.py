"""Foundation tests for API health and auth boundaries."""

from __future__ import annotations

import secrets
import time
from unittest import TestCase

import pytest
from httpx import ASGITransport, AsyncClient

from api.auth import (
    AuthSettings,
    create_signed_token,
    get_auth_settings,
)
from api.errors import ApiError
from api.main import ApiSettings, app, create_app
from api.policy import (
    BranchGrant,
    IdentityType,
    Principal,
    StaffRole,
    require_branch_role,
)

TEST_SIGNING_KEY = secrets.token_urlsafe(32)


@pytest.mark.asyncio
async def test_health_and_docs_visibility_are_env_controlled() -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-001
    AC-001 verifies /api/health is available and private docs are exposed
    only when environment configuration enables them.
    """

    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        health_response = await client.get("/api/health")
        default_openapi_response = await client.get("/openapi.json")

    docs_app = create_app(ApiSettings(docs_enabled=True))
    docs_transport = ASGITransport(app=docs_app)
    async with AsyncClient(
        transport=docs_transport,
        base_url="http://testserver",
    ) as client:
        enabled_openapi_response = await client.get("/openapi.json")

    checks = TestCase()
    checks.assertEqual(health_response.status_code, 200)
    checks.assertEqual(health_response.json(), {"status": "ok"})
    checks.assertEqual(default_openapi_response.status_code, 404)
    checks.assertEqual(enabled_openapi_response.status_code, 200)
    checks.assertEqual(
        enabled_openapi_response.json()["info"]["title"],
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


@pytest.mark.asyncio
async def test_health_response_discloses_only_minimal_status() -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-004
    AC-005 verifies foundation health contracts expose no dependencies,
    secrets, region names, jobs, payments, or operational records.
    """

    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        response = await client.get("/api/health")

    checks = TestCase()
    checks.assertEqual(response.status_code, 200)
    checks.assertEqual(response.json(), {"status": "ok"})
    checks.assertEqual(set(response.json()), {"status"})


@pytest.mark.asyncio
async def test_staff_identity_requires_mfa_and_server_grants() -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-004
    AC-005 verifies identity policy rejects staff tokens without MFA and
    resolves branch permissions from server-side grants.
    """

    settings = AuthSettings(
        issuer="pulse-fit-local",
        audience="pulse-fit-api",
        signing_secret=TEST_SIGNING_KEY,
    )
    token = create_signed_token(
        {
            "sub": "staff-2",
            "identity_type": "staff",
            "staff_id": "staff-2",
            "mfa_verified": False,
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

    principal = Principal(
        subject="staff-2",
        identity_type=IdentityType.STAFF,
        issuer="pulse-fit-local",
        audience="pulse-fit-api",
        staff_role=StaffRole.HEAD_OFFICE,
        staff_id="staff-2",
        mfa_verified=True,
    )
    role_resolver = _StaticRoleResolver(())
    branch_resolver = _StaticBranchResolver(
        (
            BranchGrant(
                branch_id="branch-a",
                roles=(StaffRole.FRONT_DESK,),
            ),
        ),
    )

    granted = await require_branch_role(
        principal,
        "branch-a",
        {StaffRole.FRONT_DESK},
        role_resolver,
        branch_resolver,
    )
    with pytest.raises(ApiError) as denied:
        await require_branch_role(
            principal,
            "branch-b",
            {StaffRole.FRONT_DESK},
            role_resolver,
            branch_resolver,
        )

    checks = TestCase()
    checks.assertEqual(response.status_code, 401)
    checks.assertEqual(response.json()["code"], "authentication_failed")
    checks.assertIs(granted, principal)
    checks.assertEqual(denied.value.status_code, 404)
    checks.assertEqual(denied.value.code, "not_found")


def test_production_auth_requires_managed_secret_configuration() -> None:
    """
    run_id=49f92a02576a4ac3a46f639e10204fcb task_id=TASK-004
    AC-005 verifies release foundation fails closed when production auth
    has no configured signing secret.
    """

    settings = AuthSettings(
        app_env="production",
        issuer="pulse-fit-local",
        audience="pulse-fit-api",
        signing_secret=None,
    )

    checks = TestCase()
    checks.assertTrue(settings.production)
    checks.assertIsNone(settings.effective_secret)
    with checks.assertRaises(RuntimeError):
        create_signed_token(
            {
                "sub": "staff-3",
                "identity_type": "staff",
                "staff_id": "staff-3",
                "mfa_verified": True,
            },
            settings=settings,
        )


class _StaticBranchResolver:
    """Test resolver for server-owned branch grants."""

    def __init__(self, grants: tuple[BranchGrant, ...]) -> None:
        self._grants = grants

    async def grants_for_staff(
        self,
        principal: Principal,
    ) -> tuple[BranchGrant, ...]:
        """Return configured branch grants."""

        _ = principal
        return self._grants


class _StaticRoleResolver:
    """Test resolver for server-owned platform roles."""

    def __init__(self, roles: tuple[StaffRole, ...]) -> None:
        self._roles = roles

    async def roles_for_staff(
        self,
        principal: Principal,
    ) -> tuple[StaffRole, ...]:
        """Return configured platform roles."""

        _ = principal
        return self._roles
