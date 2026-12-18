import { render, screen } from '@testing-library/react';
import { ApolloProvider } from '@apollo/client';
import { useAuth } from '@clerk/clerk-react';
import App from './App';
import { createApolloClient } from './apolloClient';

vi.mock('@clerk/clerk-react', () => ({
  useAuth: vi.fn(),
  SignedOut: ({ children }) => useAuth().isSignedIn ? null : children,
  SignIn: () => <h1>Clerk sign in</h1>,
  SignUp: () => <h1>Clerk sign up</h1>,
  UserButton: () => null,
  SignedIn: ({ children }) => useAuth().isSignedIn ? children : null,
}));

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  vi.mocked(useAuth).mockReturnValue({ isSignedIn: false });
});

test('visitors can sign in from the home page', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
  expect(screen.queryByText('Dashboard')).toBeNull();
});

test.each([
  ['/', true, '/dashboard'],
  ['/', false, '/'],
  ['/sign-in', true, '/dashboard'],
  ['/sign-in', false, '/'],
])('the brand on %s links to the expected page (signed in: %s)', (path, isSignedIn, destination) => {
  window.history.replaceState(null, '', path);
  vi.mocked(useAuth).mockReturnValue({ isSignedIn });

  render(<App />);

  expect(screen.getByRole('link', { name: 'Presents' })).toHaveAttribute('href', destination);
});

function renderProfileAt(path, { isSignedIn = false, users = [] } = {}) {
  window.history.replaceState(null, '', path);
  vi.mocked(useAuth).mockReturnValue({ isSignedIn });
  vi.stubEnv('REACT_APP_HASURA_URL', 'https://example.invalid/graphql');
  const fetchProfile = vi.fn().mockResolvedValue({
    status: 200,
    text: async () => JSON.stringify({ data: { users } }),
  });
  vi.stubGlobal('fetch', fetchProfile);
  const getToken = vi.fn();
  const client = createApolloClient({ getToken, isSignedIn });

  render(<ApolloProvider client={client}><App /></ApolloProvider>);
  return { fetchProfile, getToken };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test.each([
  ['/ana?ref=share#list', false],
  ['/u/ana?ref=share#list', false],
  ['/ana?ref=share#list', true],
  ['/u/ana?ref=share#list', true],
])('%s loads the canonical profile with anonymous access (signed in: %s)', async (path, isSignedIn) => {
  const { fetchProfile, getToken } = renderProfileAt(path, {
    isSignedIn,
    users: [{ username: 'ana', display_name: 'Ana', avatar_url: null, gifts: [] }],
  });

  expect(await screen.findByText('@ana')).toBeInTheDocument();
  expect(window.location.pathname + window.location.search + window.location.hash).toBe('/ana?ref=share#list');
  expect(screen.getByRole('link', { name: isSignedIn ? 'My list' : 'Create my list' }))
    .toHaveAttribute('href', isSignedIn ? '/dashboard' : '/sign-up');
  expect(fetchProfile).toHaveBeenCalledTimes(1);
  const { body, headers } = fetchProfile.mock.calls[0][1];
  expect(JSON.parse(body)).toMatchObject({ operationName: 'PublicProfile', variables: { username: 'ana' } });
  expect(headers['x-hasura-role']).toBe('anonymous');
  expect(headers.authorization).toBeUndefined();
  expect(getToken).not.toHaveBeenCalled();
});

test.each([
  ['/missing', '/missing', 'missing'],
  ['/u/bad%20handle', '/bad%20handle', 'bad handle'],
])('%s shows the existing profile not-found screen', async (path, canonical, username) => {
  const { fetchProfile } = renderProfileAt(path);

  expect(await screen.findByRole('heading', { name: 'Profile not found' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  expect(window.location.pathname).toBe(canonical);
  expect(JSON.parse(fetchProfile.mock.calls[0][1].body).variables).toEqual({ username });
});

test.each([
  ['/dashboard', '/sign-in', 'Clerk sign in'],
  ['/SIGN-IN', '/SIGN-IN', 'Clerk sign in'],
  ['/sign-in/factor-one', '/sign-in/factor-one', 'Clerk sign in'],
  ['/sign-up', '/sign-up', 'Clerk sign up'],
])('%s keeps the static route and its access behavior', (path, destination, heading) => {
  const { fetchProfile } = renderProfileAt(path);

  expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  expect(window.location.pathname).toBe(destination);
  expect(fetchProfile).not.toHaveBeenCalled();
});

test('a handle matching a static route stays reachable through its legacy link', async () => {
  renderProfileAt('/u/dashboard', {
    users: [{ username: 'dashboard', display_name: 'Example', avatar_url: null, gifts: [] }],
  });

  expect(await screen.findByText('@dashboard')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/u/dashboard');
});
