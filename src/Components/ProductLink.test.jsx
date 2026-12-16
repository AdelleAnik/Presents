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
  expect(await screen.findByDisplayValue('Serum')).toBeInTheDocument();
  expect(screen.getByText('24.99')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'My serum' } });
  fireEvent.change(screen.getByLabelText('Product link (optional)'), { target: { value: '' } });
  expect(screen.getByDisplayValue('My serum')).toBeInTheDocument();
  expect(screen.queryByText('24.99')).toBeNull();
});
test('store errors leave the link editable', async () => {
  global.fetch = vi.fn().mockResolvedValue({ ok: false });
  render(<Form />);
  paste();
  expect(await screen.findByText(/Could not read/)).toBeInTheDocument();
  expect(screen.getByDisplayValue('https://example.com/p')).toBeEnabled();
});
