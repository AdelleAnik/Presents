import ThemeSettings from '../themes/ThemeSettings';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing';
import { gql } from '@apollo/client';
import PublicProfilePage from './PublicProfilePage';

vi.mock('@clerk/clerk-react', async () => {
  const { useSettings } = await import('../themes/ThemeSettings');
  return {
    useAuth: () => ({ isSignedIn: Boolean(useSettings()) }),
    SignedIn: ({ children }) => useSettings() ? children : null,
    SignedOut: ({ children }) => useSettings() ? null : children,
  };
});

const request = {
  query: gql`query PublicProfile($username: String!) {
    users(where: {username: {_eq: $username}}, limit: 1) {
      username display_name avatar_url
      gifts: owner(where: {is_public: {_eq: true}}, order_by: {created_at: desc}) {
        id name price description category url image_url
      }
    }
  }`,
  variables: { username: 'ana' },
};

test.each([
  [true, 'Dashboard'],
  [false, 'Landing page'],
])('the public profile brand navigates correctly (signed in: %s)', async (signedIn, heading) => {
  const viewer = signedIn ? {} : null;
  const mock = {
    request,
    result: { data: { users: [{ username: 'ana', display_name: 'Ana', avatar_url: null, gifts: [] }] } },
  };
  render(
    <MockedProvider mocks={[mock]}>
      <MemoryRouter initialEntries={['/u/ana']}>
        <Routes>
          <Route path="/u/:username" element={<ThemeSettings user={viewer}><PublicProfilePage /></ThemeSettings>} />
          <Route path="/dashboard" element={<h1>Dashboard</h1>} />
          <Route path="/" element={<h1>Landing page</h1>} />
        </Routes>
      </MemoryRouter>
    </MockedProvider>
  );

  fireEvent.click(await screen.findByRole('link', { name: 'Presents' }));
  expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
});

test.each([false, true])('shows public gifts with the viewer theme (signed in: %s)', async signedIn => {
  const viewer = signedIn ? {
    unsafeMetadata: { presentsTheme: { name: 'Ocean', mode: 'Dark' } },
    update: vi.fn(),
  } : null;
  const mock = {
    request,
    result: { data: { users: [{
      username: 'ana', display_name: 'Ana', avatar_url: null,
      gifts: [{ id: 1, name: 'Livro', description: 'Capa dura', price: '',
        category: 'Livros', url: '', image_url: null }],
    }] } },
  };
  render(
    <MockedProvider mocks={[mock]} addTypename={false}>
      <MemoryRouter initialEntries={['/u/ana']}>
        <Routes>
          <Route path="/u/:username" element={<ThemeSettings user={viewer}><PublicProfilePage /></ThemeSettings>} />
        </Routes>
      </MemoryRouter>
    </MockedProvider>
  );
  await screen.findByText('Livros');
  expect(screen.queryByLabelText(/^(Rename|Show|Hide) Livros/)).toBeNull();
  fireEvent.click(screen.getByText('Livros'));
  expect(screen.getByText(signedIn ? 'My list' : 'Create my list'))
    .toHaveAttribute('href', signedIn ? '/dashboard' : '/sign-up');
  expect(screen.getByText('@ana')).toBeInTheDocument();
  expect(screen.queryByText(/public gifts/i)).toBeNull();
  expect(screen.queryByLabelText('Edit gift')).toBeNull();
  expect(screen.queryByLabelText('Delete gift')).toBeNull();
  expect(screen.queryByLabelText('Add gift')).toBeNull();
  expect(screen.getByText('Livro').closest('a')).toBeNull();
  expect(screen.queryByText(/CAD\$/)).toBeNull();
  expect(screen.getByTestId('CardGiftcardIcon')).toBeInTheDocument();
  expect(screen.getByText('Capa dura')).toBeInTheDocument();
  const picker = screen.queryByRole('button', { name: 'Themes' });
  if (!signedIn) {
    expect(picker).toBeNull();
    return;
  }
  expect(document.documentElement.dataset.palette).toBe('Ocean');
  expect(viewer.update).not.toHaveBeenCalled();
  fireEvent.click(picker);
  fireEvent.click(screen.getByText('Mocha'));
  await screen.findByText('Synced across your devices');
  expect(viewer.update).toHaveBeenCalledWith({
    unsafeMetadata: { presentsTheme: { name: 'Mocha', mode: 'Dark' } },
  });
});

test('retries a failed request and offers home for a missing profile', async () => {
  render(
    <MockedProvider mocks={[
      { request, error: new Error('Offline') },
      { request, result: { data: { users: [] } } },
    ]}>
      <MemoryRouter initialEntries={['/u/ana']}>
        <Routes>
          <Route path="/u/:username" element={<PublicProfilePage />} />
          <Route path="/" element={<h1>Home</h1>} />
        </Routes>
      </MemoryRouter>
    </MockedProvider>
  );
  fireEvent.click(await screen.findByText('Try again'));
  await screen.findByText('Profile not found');
  fireEvent.click(screen.getByText('Back to home'));
  await screen.findByText('Home');
});
