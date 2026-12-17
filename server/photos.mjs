import { createHash, randomUUID } from 'node:crypto';

const limit = 2 * 1024 * 1024;
const timeout = () => AbortSignal.timeout(15000);
const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
const digest = (algorithm, text) => createHash(algorithm).update(text);

async function query(env, token, query, variables) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = token;
    headers['x-hasura-role'] = 'user';
  } else headers['x-hasura-role'] = 'anonymous';
  const result = await fetch(env.REACT_APP_HASURA_URL, {
    method: 'POST', headers, body: JSON.stringify({ query, variables }), redirect: 'error', signal: timeout(),
  });
  const body = await result.json();
  return result.ok && !body.errors ? body.data : null;
}

async function cloud(env, action, id, file) {
  const params = { public_id: id, timestamp: Math.floor(Date.now() / 1000), type: 'authenticated' };
  if (file) Object.assign(params, { allowed_formats: 'jpg,jpeg', overwrite: 'false', transformation: 'c_limit,h_1600,w_1600' });
  const canonical = Object.keys(params).sort().map(key => key + '=' + params[key]).join('&');
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) form.set(key, value);
  form.set('api_key', env.CLOUDINARY_API_KEY);
  form.set('signature', digest('sha256', canonical + env.CLOUDINARY_API_SECRET).digest('hex'));
  if (file) form.set('file', file, 'gift.jpg');
  const result = await fetch('https://api.cloudinary.com/v1_1/' + encodeURIComponent(env.CLOUDINARY_CLOUD_NAME) + '/image/' + action,
    { method: 'POST', body: form, signal: timeout(), redirect: 'error' });
  if (!result.ok) throw Error('Cloudinary request failed');
  return result.json();
}

async function deliver(env, id) {
  const path = id + '.jpg';
  const signature = digest('sha1', path + env.CLOUDINARY_API_SECRET).digest('base64url').slice(0, 8);
  const url = 'https://res.cloudinary.com/' + encodeURIComponent(env.CLOUDINARY_CLOUD_NAME) +
    '/image/authenticated/s--' + signature + '--/' + path;
  const image = await fetch(url, { signal: timeout(), redirect: 'error' });
  if (!image.ok || image.headers.get('content-type') !== 'image/jpeg') return reply(404);
  return new Response(image.body, { headers: {
    'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}

export async function photo(request, env) {
  const url = new URL(request.url);
  const method = request.method;
  if (!['POST', 'GET', 'DELETE'].includes(method)) return reply(405);
  if (method !== 'GET' && request.headers.get('origin') !== url.origin) return reply(403);
  const token = request.headers.get('authorization');
  if (method !== 'GET' && !token?.startsWith('Bearer ')) return reply(401);
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET || !env.REACT_APP_HASURA_URL) return reply(503);
  let key = url.searchParams.get('id');
  // Keep existing profile photos readable, but only allow gift uploads.
  const avatar = key?.startsWith('avatar-');
  if ((avatar && method !== 'GET') || (method === 'POST' && url.searchParams.has('kind'))) return reply(400);
  if (method !== 'POST' && !/^(?:avatar-)?[a-f0-9]{24}-[a-f0-9]{32}$/.test(key)) return reply(400);
  try {
    let owner;
    if (token) {
      // Hasura verifies the Clerk JWT and restricts users to the signed-in profile.
      const data = await query(env, token, 'query PhotoOwner { users(limit: 2) { user_id } }');
      if (data?.users?.length === 1 && Number.isInteger(data.users[0].user_id)) {
        owner = digest('sha256', 'presents:' + data.users[0].user_id).digest('hex').slice(0, 24);
      }
    }
    if (method === 'POST') {
      if (!owner) return reply(401);
      if (request.headers.get('content-type') !== 'image/jpeg') return reply(415);
      if (Number(request.headers.get('content-length')) > limit) return reply(413);
      const file = await request.blob();
      if (file.size > limit) return reply(413);
      if (Buffer.from(await file.slice(0, 3).arrayBuffer()).toString('hex') !== 'ffd8ff') return reply(415);
      key = owner + '-' + randomUUID().replaceAll('-', '');
      const result = await cloud(env, 'upload', 'presents/' + key, file);
      if (result.public_id !== 'presents/' + key || result.type !== 'authenticated') return reply(502);
      return Response.json({ url: '/api/photo?id=' + key }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const mine = owner && key.startsWith(owner + '-');
    if (method === 'DELETE' && !mine) return reply(403);
    if (!mine || method === 'DELETE') {
      // Guests only see rows allowed by anonymous SELECT. Only delete unreferenced images.
      const data = await query(env, mine ? token : null,
        avatar
          ? 'query AvatarReference($url: String!) { users(where: {avatar_url: {_eq: $url}}, limit: 1) { avatar_url } }'
          : 'query PhotoReference($url: String!) { presents(where: {image_url: {_eq: $url}}, limit: 1) { image_url } }',
        { url: '/api/photo?id=' + key });
      const references = avatar ? data?.users : data?.presents;
      if (!Array.isArray(references)) return reply(403);
      if (method === 'DELETE') {
        if (references.length) return reply(409);
        await cloud(env, 'destroy', 'presents/' + key);
        return reply(204);
      }
      if (!references.length) return reply(404);
    }
    return await deliver(env, 'presents/' + key);
  } catch {
    return reply(502);
  }
}
