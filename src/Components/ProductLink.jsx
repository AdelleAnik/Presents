import { useAuth } from '@clerk/clerk-react';
import { useEffect, useRef, useState } from 'react';
import { Button, CircularProgress, TextField, Typography } from '@mui/material';
import GiftImage from './GiftImage';

const keys = ['name', 'price', 'image_url'];

export default function ProductLink({ formData, setFormData, saving, validation, fieldStyles }) {
  const { getToken } = useAuth();
  const controller = useRef(null);
  const imported = useRef({});
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  useEffect(() => () => controller.current?.abort(), []);

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setStatus('idle');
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
    if (!url || saving) return;
    if (!/^https:\/\/\S+$/i.test(url)) {
      setStatus('manual');
      setMessage('Use an HTTPS product link or enter the details below.');
      return;
    }
    const request = new AbortController();
    controller.current = request;
    setStatus('loading');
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
        if (current.url.trim() !== url) return current;
        const next = { ...current };
        for (const key of Object.keys(values)) {
          if (!current[key] || current[key] === previous[key]) next[key] = values[key];
        }
        return next;
      });
      setStatus('success');
      setMessage(product.currency && product.currency !== 'CAD'
        ? 'This store uses another currency. You can add a price in CAD.'
        : 'Review the details and choose a category.');
    } catch {
      if (controller.current === request) setStatus('failed');
    } finally {
      clearTimeout(timeout);
      if (controller.current === request) controller.current = null;
    }
  }

  const showValidation = validation?.error || status === 'success' || status === 'manual';
  return (
    <div style={{ marginBottom: 18 }}>
      <TextField
        {...validation}
        sx={fieldStyles}
        fullWidth
        label="Product link (optional)"
        name="url"
        value={formData.url}
        placeholder="https://…"
        disabled={saving}
        InputProps={{
          endAdornment: status === 'loading'
            ? <CircularProgress size={19} color="secondary" aria-label="Looking up product" />
            : showValidation ? validation?.InputProps?.endAdornment : null,
        }}
        onChange={e => changeUrl(e.target.value)}
        onBlur={e => {
          if (status === 'idle') fill(e.target.value.trim());
        }}
        onPaste={e => {
          const url = e.clipboardData.getData('text').trim();
          if (!/^https?:\/\//i.test(url)) return;
          e.preventDefault();
          changeUrl(url);
          fill(url);
        }}
      />
      {!validation?.error && (
        <Typography component="div" role="status" variant="caption" color="text.secondary">
          {status === 'failed' ? <>
            Could not read this store. Enter details manually or{' '}
            <Button type="button" disabled={saving} onClick={() => fill(formData.url.trim())}
              sx={{ p: 0, minWidth: 0, color: 'var(--retry)', textTransform: 'none', font: 'inherit', fontWeight: 700 }}>
              Try again
            </Button>
          </> : status === 'loading' ? 'Looking up product…' : message || 'Paste a product link to autofill details.'}
        </Typography>
      )}
      {formData.image_url && <div className="product-preview"><GiftImage src={formData.image_url} /></div>}
    </div>
  );
}
