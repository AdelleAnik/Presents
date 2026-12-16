import { useRef, useState } from 'react';
import { Button } from '@mui/material';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import GiftImage from './GiftImage';
import { compressPhoto } from '../utils/photos';

export default function PhotoField({ src, change, busy, setBusy, saving, label = "Gift" }) {
  const picker = useRef(null);
  const [error, setError] = useState('');

  async function choose(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const photo = await compressPhoto(file);
      if (picker.current) change(URL.createObjectURL(photo), photo);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="photo-field">
    <input hidden ref={picker} type="file" aria-label={label + " photo"} disabled={busy || saving}
      accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={choose} />
    <div className="photo-actions">
      {src && <div className="product-preview"><GiftImage src={src} alt={label + " preview"} /></div>}
      <Button disabled={busy || saving} onClick={() => picker.current.click()}
        startIcon={<AddPhotoAlternateOutlined />}>
        {busy ? 'Preparing...' : src ? 'Replace photo' : 'Choose photo'}
      </Button>
      {src && <Button disabled={saving || busy} onClick={() => { change('', null); setError(''); }}>Remove</Button>}
    </div>
    {error && <small role="alert">{error}</small>}
  </div>;
}
