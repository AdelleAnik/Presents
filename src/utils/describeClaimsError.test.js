import { describeClaimsError } from './describeClaimsError';

function token(roles) {
  return 'header.' + btoa(JSON.stringify({
    'https://hasura.io/jwt/claims': {
      'x-hasura-allowed-roles': roles,
      'x-hasura-default-role': 'user',
      'x-hasura-user-id': 'user_private',
    },
  })) + '.signature';
}

test('identifies nested roles without returning the payload', () => {
  expect(describeClaimsError(token([['user', 'anonymous']]))).toBe('Nested array in x-hasura-allowed-roles.');
  expect(describeClaimsError(token(['user', 'anonymous']))).toMatch(/Hasura Cloud/);
  expect(describeClaimsError(undefined)).toMatch(/Could not read/);
});
