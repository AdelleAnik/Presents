import { gql } from '@apollo/client';
import { createApolloClient } from './apolloClient';

const query = gql`query Check { __typename }`;
const originalFetch = global.fetch;
const originalEnv = process.env;

beforeEach(() => {
  process.env = { ...originalEnv, REACT_APP_HASURA_URL: 'https://example.invalid/graphql' };
  global.fetch = jest.fn().mockResolvedValue({
    status: 200,
    text: async () => JSON.stringify({ data: { __typename: 'query_root' } }),
  });
});

afterEach(() => {
  global.fetch = originalFetch;
  process.env = originalEnv;
});

test('anonymous requests use the anonymous role', async () => {
  await createApolloClient({ isSignedIn: false }).query({ query, fetchPolicy: 'network-only' });
  const headers = global.fetch.mock.calls[0][1].headers;
  expect(headers['x-hasura-role']).toBe('anonymous');
  expect(headers.authorization).toBeUndefined();
});

test('signed-in requests use the Hasura token', async () => {
  const getToken = jest.fn().mockResolvedValue('test-token');
  await createApolloClient({ isSignedIn: true, getToken }).query({ query, fetchPolicy: 'network-only' });
  expect(getToken).toHaveBeenCalledWith({ template: 'hasura' });
  const headers = global.fetch.mock.calls[0][1].headers;
  expect(headers.authorization).toBe('Bearer test-token');
  expect(headers['x-hasura-role']).toBeUndefined();
});

test('missing token blocks authenticated requests', async () => {
  const client = createApolloClient({ isSignedIn: true, getToken: async () => null });
  await expect(client.query({ query, fetchPolicy: 'network-only' })).rejects.toThrow(/Missing Clerk token/);
  expect(global.fetch).not.toHaveBeenCalled();
});

test('public profile uses visitor permissions even when signed in', async () => {
  const getToken = jest.fn();
  const client = createApolloClient({ isSignedIn: true, getToken });
  await client.query({ query, fetchPolicy: 'no-cache', context: { publicProfile: true } });
  expect(getToken).not.toHaveBeenCalled();
  expect(global.fetch.mock.calls[0][1].headers['x-hasura-role']).toBe('anonymous');
});
