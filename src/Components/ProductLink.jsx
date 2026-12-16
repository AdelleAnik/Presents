import { useAuth } from '@clerk/clerk-react';
import { useEffect, useRef, useState } from 'react';
import { Button, TextField, Typography } from '@mui/material';
import GiftImage from './GiftImage';

const keys = ['name', 'price', 'image_url'];

export default function ProductLink({ formData, setFormData, saving, validation, fieldStyles }) {
  const { getToken } = useAuth();
  const controller = useRef(null);
  const imported = useRef({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => () => controller.current?.abort(), []);

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setMessage('');
  }

  function changeUrl(url) {
    cancel();
    const previous = imported.current;
    setFormData(current => {
      const next = { ...current, url };
      for (const key of keys) {
        if (current[key] === previous[key]) next[key] = '';
      }
      return next;
    });
  }

  async function fill(url) {
    cancel();
    if (!/^https:\/\/\S+$/i.test(url)) {
      setMessage('Use an HTTPS product link or enter the details below.');
      return;
    }
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    const timeout = setTimeout(() => request.abort(), 15000);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (import.meta.env.PROD) {
        const token = await getToken();
        if (!token) throw new Error('Session required');
        headers.Authorization = 'Bearer ' + token;
      }
      const response = await fetch('/api/product', {
        method: 'POST', credentials: 'omit', signal: request.signal,
        headers, redirect: 'error',
        body: JSON.stringify({ url }),
      });
      if (!response.ok) throw new Error();
      const product = await response.json();
      if (request.signal.aborted) throw new Error('Cancelled');
      const previous = imported.current;
      const values = {};
      for (const key of keys) {
        if (!formData[key] || formData[key] === previous[key]) values[key] = product[key] || '';
      }
      imported.current = values;
      setFormData(current => {
        if (current.url !== url) return current;
        const next = { ...current };
        for (const key of Object.keys(values)) {
          if (!current[key] || current[key] === previous[key]) next[key] = values[key];
        }
        return next;
      });
      setMessage(product.currency && product.currency !== 'CAD'
        ? 'This store uses another currency. You can add a price in CAD.'
        : 'Review the details and choose a category.');
    } catch {
      if (controller.current === request) setMessage('Could not read this store. You can enter the details below.');
    } finally {
      clearTimeout(timeout);
      if (controller.current === request) setBusy(false);
    }
  }

  return (
    <div style={{ marginBottom: 18 }}>
      <div className="gift-link-row">
        <TextField {...validation} sx={fieldStyles} fullWidth label="Product link (optional)" name="url" value={formData.url}
          placeholder="https://…" disabled={saving}
          onChange={e => changeUrl(e.target.value)}
          onPaste={e => {
            const url = e.clipboardData.getData('text').trim();
            if (!/^https?:\/\//i.test(url)) return;
            e.preventDefault();
            changeUrl(url);
            fill(url);
          }} />
        <Button type="button" disabled={saving || !formData.url.trim()}
          onClick={() => busy ? cancel() : fill(formData.url)}
          sx={{
            color: '#86288e', bgcolor: '#f7e6fb', borderRadius: '999px',
            px: 2, minHeight: 40, textTransform: 'none', fontWeight: 700,
            '&:hover': { bgcolor: '#efd2f7' },
            '&.Mui-disabled': { bgcolor: '#f6eff8', color: '#927b99' },
          }}>
          {busy ? 'Cancel' : 'Autofill'}
        </Button>
      </div>
      <Typography role="status" variant="caption" color="text.secondary">
        {busy ? 'Looking up product…' : message || 'Paste a store link to fill in the name, image and price.'}
      </Typography>
      {formData.image_url && <div className="product-preview"><GiftImage src={formData.image_url} /></div>}
    </div>
  );
}
