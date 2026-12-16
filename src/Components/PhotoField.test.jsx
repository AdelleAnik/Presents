import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing';
import AddItemForm, { UPDATE_PRESENT } from './AddItemForm';
import { compressPhoto } from '../utils/photos';

vi.mock('@clerk/clerk-react', () => ({ useAuth: () => ({ getToken: async () => 'session' }) }));
vi.mock('../utils/photos', async importOriginal => ({
  ...await importOriginal(),
  compressPhoto: vi.fn(),
}));

afterEach(() => vi.unstubAllGlobals());

test('defers upload until save, retains the draft after failure and saves the returned reference on retry', async () => {
  const photo = new Blob(['photo'], { type: 'image/jpeg' });
  compressPhoto.mockResolvedValue(photo);
  const reference = '/api/photo?id=' + 'a'.repeat(24) + '-' + 'b'.repeat(32);
  const changes = { name: 'Book', category: 'Books', description: '', price: '', image_url: reference, url: '', is_public: false };
  const success = vi.fn();
  const request = vi.fn().mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ url: reference }) });
  vi.stubGlobal('fetch', request);
  const original = URL;
  vi.stubGlobal('URL', class extends original {
    static createObjectURL() { return 'blob:preview'; }
    static revokeObjectURL() {}
  });
  render(<MockedProvider addTypename={false} mocks={[{
    request: { query: UPDATE_PRESENT, variables: { id: 5, changes } },
    result: { data: { update_presents_by_pk: { id: 5 } } },
  }]}>
    <AddItemForm initialData={{ id: 5, name: 'Book', category: 'Books' }}
      categories={['Books']} onClose={vi.fn()} onSuccess={success} />
  </MockedProvider>);
  fireEvent.change(screen.getByLabelText('Gift photo'), { target: { files: [photo] } });
  await screen.findByText('Replace photo');
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Update'));
  await screen.findByText(/Photo upload failed/);
  expect(success).not.toHaveBeenCalled();
  expect(screen.getByDisplayValue('Book')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Update'));
  await waitFor(() => expect(success).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledWith('/api/photo', expect.objectContaining({
    method: 'POST', body: photo, headers: { Authorization: 'Bearer session' },
  }));
});

test('keeps store photos as links without exposing URL controls', async () => {
  const changes = { name: 'Book', category: 'Books', description: '', price: '',
    image_url: 'https://example.com/book.jpg', url: '', is_public: false };
  const success = vi.fn();
  render(<MockedProvider addTypename={false} mocks={[{
    request: { query: UPDATE_PRESENT, variables: { id: 5, changes } },
    result: { data: { update_presents_by_pk: { id: 5 } } },
  }]}>
    <AddItemForm initialData={{ id: 5, ...changes }}
      categories={['Books']} onClose={vi.fn()} onSuccess={success} />
  </MockedProvider>);
  expect(screen.getByAltText('Gift preview')).toHaveAttribute('src', changes.image_url);
  expect(screen.queryByText(/image url/i)).toBeNull();
  expect(screen.queryByLabelText(/image url/i)).toBeNull();
  fireEvent.click(screen.getByText('Update'));
  await waitFor(() => expect(success).toHaveBeenCalledOnce());
});
