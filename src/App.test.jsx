import { render, screen } from '@testing-library/react';
import { useAuth } from '@clerk/clerk-react';
import App from './App';

vi.mock('@clerk/clerk-react', () => ({
  useAuth: vi.fn(),
  SignedOut: ({ children }) => useAuth().isSignedIn ? null : children,
  SignIn: () => null,
  SignUp: () => null,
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
