import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ProductLink from './ProductLink';

vi.mock('@clerk/clerk-react', () => ({ useAuth: () => ({}) }));

function Form() {
  const [data, setData] = useState({ name: '', url: '', price: '', image_url: '' });
  return <>
    <ProductLink formData={data} setFormData={setData} saving={false} />
    <input aria-label="Name" value={data.name} onChange={e => setData({ ...data, name: e.target.value })} />
    <output>{data.price}</output>
  </>;
}
const original = global.fetch;
afterEach(() => { global.fetch = original; });
function paste() {
  fireEvent.paste(screen.getByLabelText('Product link (optional)'), { clipboardData: { getData: () => 'https://example.com/p' } });
}
test('paste fills the product and changing the link keeps manual edits', async () => {
  global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({
    name: 'Serum', price: '24.99', image_url: 'https://example.com/p.jpg',
  }) });
  render(<Form />);
  paste();
  fireEvent.blur(screen.getByLabelText('Product link (optional)'));
  expect(global.fetch).toHaveBeenCalledOnce();
  expect(await screen.findByDisplayValue('Serum')).toBeInTheDocument();
  expect(screen.getByText('24.99')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'My serum' } });
  fireEvent.change(screen.getByLabelText('Product link (optional)'), { target: { value: '' } });
  expect(screen.getByDisplayValue('My serum')).toBeInTheDocument();
  expect(screen.queryByText('24.99')).toBeNull();
});
test('typed links load once on blur and empty links do nothing', async () => {
  global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ name: 'Book' }) });
  render(<Form />);
  const link = screen.getByLabelText('Product link (optional)');
  fireEvent.blur(link);
  fireEvent.change(link, { target: { value: ' https://example.com/book ' } });
  expect(global.fetch).not.toHaveBeenCalled();
  fireEvent.blur(link);
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
  expect(await screen.findByDisplayValue('Book')).toBeInTheDocument();
  fireEvent.blur(link);
  expect(global.fetch).toHaveBeenCalledOnce();
  expect(screen.queryByRole('progressbar')).toBeNull();
});
test('store errors show a plain manual-entry message without retrying on blur', async () => {
  global.fetch = vi.fn().mockResolvedValue({ ok: false });
  render(<Form />);
  paste();
  const hint = await screen.findByText('Unable to read link. Please enter the remaining details manually.');
  expect(hint).toHaveAttribute('role', 'status');
  expect(hint.childElementCount).toBe(0);
  const link = screen.getByDisplayValue('https://example.com/p');
  expect(link).toBeEnabled();
  fireEvent.blur(link);
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'My book' } });
  expect(screen.getByDisplayValue('My book')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledOnce();
});
