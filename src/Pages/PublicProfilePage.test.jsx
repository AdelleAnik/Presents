import ThemeSettings from '../themes/ThemeSettings';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing';
import { gql } from '@apollo/client';
import PublicProfilePage from './PublicProfilePage';

test.each([false, true])('shows public gifts with the viewer theme (signed in: %s)', async signedIn => {
  const viewer = signedIn ? {
    unsafeMetadata: { presentsTheme: { name: 'Ocean', mode: 'Dark' } },
    update: vi.fn(),
  } : null;
  const mock = {
    request: {
      query: gql`query PublicProfile($username: String!) {
        users(where: {username: {_eq: $username}}, limit: 1) {
          username display_name avatar_url
          gifts: owner(where: {is_public: {_eq: true}}, order_by: {created_at: desc}) {
            id name price description category url image_url
          }
        }
      }`,
      variables: { username: 'ana' },
    },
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
  fireEvent.click(await screen.findByText('Livros'));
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
