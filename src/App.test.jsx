import { render, screen } from '@testing-library/react';
import App from './App';

vi.mock('@clerk/clerk-react', () => ({
  SignedOut: ({ children }) => children,
  SignIn: () => null,
  SignUp: () => null,
  UserButton: () => null,
  SignedIn: () => null,
}));

test('visitors can sign in from the home page', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
  expect(screen.queryByText('Dashboard')).toBeNull();
});
