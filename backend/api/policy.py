"""Authorization policy contracts for branch and record access."""

from __future__ import annotations

from collections.abc import Sequence
from enum import StrEnum
from typing import Protocol

from pydantic import BaseModel, ConfigDict, Field

from api.errors import authorization_denied


class IdentityType(StrEnum):
    """Supported identity populations."""

    MEMBER = "member"
    STAFF = "staff"


class StaffRole(StrEnum):
    """Platform staff roles."""

    FRONT_DESK = "front_desk"
    TRAINER = "trainer"
    BRANCH_MANAGER = "branch_manager"
    HEAD_OFFICE = "head_office"
    DEVELOPER = "developer"


class BranchGrant(BaseModel):
    """Staff access grant for one branch."""

    model_config = ConfigDict(frozen=True)

    branch_id: str = Field(min_length=1)
    roles: tuple[StaffRole, ...] = Field(default_factory=tuple)


class Principal(BaseModel):
    """Authenticated platform principal."""

    model_config = ConfigDict(frozen=True)

    subject: str = Field(min_length=1)
    identity_type: IdentityType
    issuer: str = Field(min_length=1)
    audience: str = Field(min_length=1)
    member_id: str | None = None
    staff_role: StaffRole | None = None
    staff_id: str | None = None
    mfa_verified: bool = False


class MemberBindingResolver(Protocol):
    """Derive member ownership at use time."""

    async def owns_member_record(
        self,
        principal: Principal,
        member_id: str,
    ) -> bool:
        """Return whether the principal owns the member record."""


class StaffBranchResolver(Protocol):
    """Derive staff branch access at use time."""

    async def grants_for_staff(
        self,
        principal: Principal,
    ) -> Sequence[BranchGrant]:
        """Return current grants for the staff principal."""


class StaffRoleResolver(Protocol):
    """Derive staff platform roles at use time."""

    async def roles_for_staff(
        self,
        principal: Principal,
    ) -> Sequence[StaffRole]:
        """Return current platform roles for the staff principal."""


class TrainerAssignmentResolver(Protocol):
    """Derive trainer roster assignments at use time."""

    async def is_assigned_trainer(
        self,
        principal: Principal,
        class_occurrence_id: str,
    ) -> bool:
        """Return whether a trainer is assigned to a class occurrence."""


def require_staff(principal: Principal) -> Principal:
    """Require a staff principal."""

    if principal.identity_type != IdentityType.STAFF:
        raise authorization_denied()
    return principal


def require_member(principal: Principal) -> Principal:
    """Require a member principal."""

    if principal.identity_type != IdentityType.MEMBER:
        raise authorization_denied()
    return principal


async def require_any_role(
    principal: Principal,
    allowed_roles: set[StaffRole],
    resolver: StaffRoleResolver,
) -> Principal:
    """Require at least one allowed platform role."""

    require_staff(principal)
    current_roles = await resolver.roles_for_staff(principal)
    if allowed_roles.isdisjoint(current_roles):
        raise authorization_denied()
    return principal


async def has_branch_role(
    principal: Principal,
    branch_id: str,
    allowed_roles: set[StaffRole],
    role_resolver: StaffRoleResolver,
    branch_resolver: StaffBranchResolver,
) -> bool:
    """Return whether the principal has a role grant for a branch."""

    current_roles = await role_resolver.roles_for_staff(principal)
    if StaffRole.HEAD_OFFICE in current_roles:
        return True
    current_grants = await branch_resolver.grants_for_staff(principal)
    return any(
        grant.branch_id == branch_id
        and not allowed_roles.isdisjoint(grant.roles)
        for grant in current_grants
    )


async def require_branch_role(
    principal: Principal,
    branch_id: str,
    allowed_roles: set[StaffRole],
    role_resolver: StaffRoleResolver,
    branch_resolver: StaffBranchResolver,
) -> Principal:
    """Require server-derived branch access."""

    require_staff(principal)
    allowed = await has_branch_role(
        principal,
        branch_id,
        allowed_roles,
        role_resolver,
        branch_resolver,
    )
    if not allowed:
        raise authorization_denied()
    return principal
