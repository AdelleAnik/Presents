export const isPhoto = src => /^\/api\/photo\?id=[a-f0-9]{24}-[a-f0-9]{32}$/.test(src);

export async function compressPhoto(file) {
  if (file.size > 15 * 1024 * 1024) throw Error('Choose a photo under 15 MB.');
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) throw Error('Choose a JPEG, PNG or WebP photo.');
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.7]) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob && blob.size <= 2 * 1024 * 1024) return blob;
    }
  } catch {
    throw Error('Could not read this photo. Try JPEG, PNG or WebP.');
  } finally {
    URL.revokeObjectURL(image.src);
  }
  throw Error('Try a smaller photo.');
}

async function request(getToken, method, url, body, signal) {
  const token = await getToken({ template: 'hasura' });
  if (!token) throw Error('Sign in again to manage photos.');
  const response = await fetch(url, {
    method, body, signal: signal || AbortSignal.timeout(30000), redirect: 'error',
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!response.ok) throw Error('Photo request failed');
  return response;
}

export async function uploadPhoto(getToken, file, kind = 'gift') {
  const avatar = kind === 'avatar';
  const response = await request(getToken, 'POST', avatar ? '/api/photo?kind=avatar' : '/api/photo', file);
  const { url } = await response.json();
  if (!(avatar ? isAvatar(url) : isPhoto(url))) throw Error('Missing photo reference');
  return url;
}

export const isAvatar = src => /^\/api\/photo\?id=avatar-[a-f0-9]{24}-[a-f0-9]{32}$/.test(src);

export async function removePhoto(getToken, url) {
  if (!isPhoto(url) && !isAvatar(url)) return;
  try { await request(getToken, 'DELETE', url); }
  catch { console.warn('Could not clean up the previous photo.'); }
}

export async function loadPhoto(getToken, url, signal) {
  if (!isPhoto(url)) throw Error('Invalid photo reference');
  const response = getToken
    ? await request(getToken, 'GET', url, undefined, signal)
    : await fetch(url, { signal, redirect: 'error', credentials: 'omit' });
  if (!response.ok) throw Error('Photo unavailable');
  return response.blob();
}
