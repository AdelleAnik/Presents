import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('@clerk/clerk-react', () => ({
  SignedOut: ({ children }) => children,
  SignedIn: () => null,
}));

test('visitors can sign in from the home page', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
  expect(screen.queryByText('Dashboard')).toBeNull();
});
