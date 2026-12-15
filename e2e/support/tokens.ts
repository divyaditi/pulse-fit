import crypto from 'node:crypto';

const issuer = 'pulse-fit-local';
const audience = 'pulse-fit-api';
const signingSecret = 'pulse-fit-local-development-secret';

function b64url(raw: Buffer | string): string {
  return Buffer.from(raw)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/u, '');
}

export function createSignedToken(
  claims: Record<string, unknown>,
  now = Math.floor(Date.now() / 1000),
): string {
  const payload = {
    iss: issuer,
    aud: audience,
    iat: now,
    exp: now + 300,
    ...claims,
  };
  const payloadSegment = b64url(
    JSON.stringify(payload, Object.keys(payload).sort(), 0),
  );
  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(payloadSegment, 'ascii')
    .digest();

  return `v1.${payloadSegment}.${b64url(signature)}`;
}

export function tokenForPrincipal(principal: Record<string, any>): string {
  const claims: Record<string, unknown> = {
    sub: principal.subject,
    identity_type: principal.identity_type,
  };

  if (principal.identity_type === 'staff') {
    claims.staff_id = principal.id;
    claims.staff_role = principal.role;
    claims.mfa_verified = Boolean(principal.mfa_verified);
  }

  if (principal.identity_type === 'member') {
    claims.member_id = principal.member_binding;
  }

  return createSignedToken(claims);
}

export function expiredTokenForCredential(
  credential: Record<string, any>,
  principal: Record<string, any>,
): string {
  const expiredAt = Math.min(
    Math.floor(new Date(credential.expired_at).getTime() / 1000),
    Math.floor(Date.now() / 1000) - 60,
  );

  return createSignedToken(
    {
      sub: credential.subject,
      identity_type: principal.identity_type,
      staff_id: principal.id,
      staff_role: principal.role,
      mfa_verified: Boolean(principal.mfa_verified),
      iat: expiredAt - 300,
      exp: expiredAt,
    },
    expiredAt - 300,
  );
}
