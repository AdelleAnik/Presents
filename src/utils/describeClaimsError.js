// Diagnostic only. Hasura remains responsible for validating the signed token.
export function describeClaimsError(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(payload))['https://hasura.io/jwt/claims'];
    if (!claims || typeof claims !== 'object') return 'Missing Hasura claims namespace.';
    const roles = claims['x-hasura-allowed-roles'];
    if (Array.isArray(roles) && roles.some(Array.isArray)) return 'Nested array in x-hasura-allowed-roles.';
    if (!Array.isArray(roles) || !roles.every(role => typeof role === 'string') || !roles.includes('user')) {
      return 'Check x-hasura-allowed-roles.';
    }
    if (claims['x-hasura-default-role'] !== 'user') return 'Check x-hasura-default-role.';
    if (!/^user_.+/.test(claims['x-hasura-user-id'])) return 'Check x-hasura-user-id.';
    return 'Check the JWT configuration in Hasura Cloud.';
  } catch {
    return 'Could not read the JWT payload.';
  }
}
