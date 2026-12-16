import { useRef, useState } from 'react';
import { Button, TextField } from '@mui/material';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import GiftImage from './GiftImage';
import { compressPhoto, isPhoto } from '../utils/photos';

export default function PhotoField({ src, change, busy, setBusy, saving, fieldStyles }) {
  const picker = useRef(null);
  const [error, setError] = useState('');
  const [showLink, setShowLink] = useState(false);
  const managed = isPhoto(src) || src.startsWith('blob:');

  async function choose(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const photo = await compressPhoto(file);
      change(URL.createObjectURL(photo), photo);
      setShowLink(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="photo-field">
    {src && <div className="product-preview"><GiftImage src={src} /></div>}
    <input hidden ref={picker} type="file" aria-label="Gift photo" disabled={busy || saving}
      accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={choose} />
    <div className="photo-actions">
      <Button disabled={busy || saving} onClick={() => picker.current.click()}
        startIcon={<AddPhotoAlternateOutlined />}>
        {busy ? 'Preparing...' : src ? 'Replace photo' : 'Choose photo'}
      </Button>
      {src && <Button disabled={saving || busy} onClick={() => { change('', null); setError(''); }}>Remove</Button>}
      {!managed && !showLink && <Button disabled={saving || busy} onClick={() => setShowLink(true)}>Use image URL</Button>}
    </div>
    {showLink && !managed && <TextField label="Image URL" name="image_url" value={src} fullWidth
      disabled={saving || busy} onChange={event => change(event.target.value.trim(), null)} sx={fieldStyles} />}
    {error && <small role="alert">{error}</small>}
  </div>;
}
