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

test.each([true, false])('cleans up the new photo only on a confirmed save rejection (%s)', async confirmed => {
  const photo = new Blob(['photo'], { type: 'image/jpeg' });
  const prefix = '/api/photo?id=' + 'a'.repeat(24) + '-';
  const previous = prefix + 'b'.repeat(32);
  const uploaded = prefix + 'c'.repeat(32);
  compressPhoto.mockResolvedValue(photo);
  const request = vi.fn(async (url, options) => {
    if (options.method === 'POST') return { ok: true, json: async () => ({ url: uploaded }) };
    return { ok: true };
  });
  vi.stubGlobal('fetch', request);
  const original = URL;
  vi.stubGlobal('URL', class extends original {
    static createObjectURL() { return 'blob:preview'; }
    static revokeObjectURL() {}
  });
  const changes = { name: 'Book', category: 'Books', description: '', price: '',
    image_url: uploaded, url: '', is_public: false };
  const mock = { request: { query: UPDATE_PRESENT, variables: { id: 5, changes } },
    ...(confirmed
      ? { result: { errors: [{ message: 'Check constraint violation. presents_category_busy' }] } }
      : { error: new Error('Connection lost') }),
  };
  const success = vi.fn();
  render(<MockedProvider addTypename={false} mocks={[mock]}>
    <AddItemForm initialData={{ id: 5, ...changes, image_url: previous }}
      categories={['Books']} onClose={vi.fn()} onSuccess={success} />
  </MockedProvider>);
  fireEvent.change(screen.getByLabelText('Gift photo'), { target: { files: [photo] } });
  await screen.findByText('Replace photo');
  fireEvent.click(screen.getByText('Update'));
  await screen.findByText(confirmed ? /Please try saving again/ : /Save not confirmed/);
  const deletes = request.mock.calls.filter(([, options]) => options.method === 'DELETE');
  expect(deletes.map(([url]) => url)).toEqual(confirmed ? [uploaded] : []);
  expect(success).not.toHaveBeenCalled();
});
