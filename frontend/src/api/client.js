export const apiRoutes = Object.freeze({
  health: '/api/health',
  currentPrincipal: '/v1/auth/me',
});

export const roles = Object.freeze({
  management: 'management',
  developer: 'developer',
  desk: 'desk',
  trainer: 'trainer',
  member: 'member',
});

export const roleLabels = Object.freeze({
  [roles.management]: 'Management',
  [roles.developer]: 'Developer',
  [roles.desk]: 'Front desk',
  [roles.trainer]: 'Trainer',
  [roles.member]: 'Member',
});

const authenticatedRoleMap = Object.freeze({
  branch_manager: roles.management,
  developer: roles.developer,
  front_desk: roles.desk,
  head_office: roles.management,
  management: roles.management,
  member: roles.member,
  trainer: roles.trainer,
});

function toDisplayName(value) {
  const [localPart] = value.split('@');

  return localPart
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');
}

export function normalizePrincipal(principal) {
  const authenticatedRole = principal?.role || principal?.staff_role;
  const role = authenticatedRoleMap[authenticatedRole];

  if (!principal?.subject || !role) {
    return null;
  }

  return {
    id: principal.subject,
    role,
    name: principal.name || principal.display_name || toDisplayName(principal.subject),
    email: principal.email || '',
  };
}

export async function getCurrentPrincipal(accessToken, fetcher = fetch) {
  const response = await fetcher(apiRoutes.currentPrincipal, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error('Sign-in failed. Check the account token and try again.');
  }

  return response.json();
}

export async function createSession(accessToken, fetcher = fetch) {
  const trimmedToken = accessToken.trim();

  if (!trimmedToken) {
    return null;
  }

  const principal = await getCurrentPrincipal(trimmedToken, fetcher);
  const identity = normalizePrincipal(principal);

  if (!identity) {
    throw new Error('The authenticated account is not authorized for this shell.');
  }

  return {
    token: trimmedToken,
    issuedAt: new Date().toISOString(),
    user: identity,
  };
}

export async function getHealth(fetcher = fetch) {
  const response = await fetcher(apiRoutes.health, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Pulse Fit API is unavailable.');
  }

  return response.json();
}
