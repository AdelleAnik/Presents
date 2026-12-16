import test from 'node:test';
import assert from 'node:assert/strict';
import { photo } from './photos.mjs';

const env = {
  CLOUDINARY_API_KEY: 'test', CLOUDINARY_API_SECRET: 'test-secret', CLOUDINARY_CLOUD_NAME: 'test-cloud',
  REACT_APP_HASURA_URL: 'https://example.com/graphql',
};
const origin = 'https://example.com';
const jpeg = new Blob([Uint8Array.of(255,216,255,217)], { type: 'image/jpeg' });
const key = 'a'.repeat(24) + '-' + 'b'.repeat(32);
function run(method, path, token, body) {
  const headers = { origin };
  if (token) headers.authorization = 'Bearer ' + token;
  return photo(new Request(origin + path, { method, body, headers }), env);
}

test('requires a linked profile and a bounded JPEG before uploading', async t => {
  const fetch = t.mock.method(global, 'fetch', async () => Response.json({ data: { users: [{ user_id: 7 }] } }));
  assert.equal((await run('POST', '/api/photo', null, jpeg)).status, 401);
  assert.equal((await run('POST', '/api/photo', 'owner', 'text')).status, 415);
  assert.equal((await run('POST', '/api/photo', 'owner', new Blob(['text'], { type: 'image/jpeg' }))).status, 415);
  assert.equal((await run('POST', '/api/photo', 'owner', new Blob([new Uint8Array(2100000)], { type: 'image/jpeg' }))).status, 413);
  assert.ok(fetch.mock.calls.every(call => call.arguments[0] === env.REACT_APP_HASURA_URL));
});

test('guest access requires a matching anonymous Hasura result', async t => {
  let visible = false;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url !== env.REACT_APP_HASURA_URL) return new Response(jpeg);
    assert.equal(options.headers['x-hasura-role'], 'anonymous');
    assert.equal(JSON.parse(options.body).variables.url, '/api/photo?id=' + key);
    return Response.json({ data: { presents: visible ? [{ image_url: key }] : [] } });
  });
  assert.equal((await run('GET', '/api/photo?id=' + key)).status, 404);
  visible = true;
  const result = await run('GET', '/api/photo?id=' + key);
  assert.equal(result.status, 200);
  assert.match(result.headers.get('Cache-Control'), /no-store/);
});

test('stores authenticated uploads and only the owner can remove an unused photo', async t => {
  let used = true;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url === env.REACT_APP_HASURA_URL) {
      const user_id = options.headers.Authorization === 'Bearer owner' ? 7 : 8;
      return Response.json({ data: { users: [{ user_id }], presents: used ? [{}] : [] } });
    }
    const body = options.body;
    assert.equal(body.get('type'), 'authenticated');
    assert.match(body.get('signature'), /^[a-f0-9]{64}$/);
    return Response.json({ public_id: body.get('public_id'), type: 'authenticated', result: 'ok' });
  });
  const response = await run('POST', '/api/photo', 'owner', jpeg);
  const { url } = await response.json();
  assert.match(url, /^\/api\/photo\?id=[a-f0-9]{24}-[a-f0-9]{32}$/);
  assert.equal((await run('DELETE', url, 'other')).status, 403);
  assert.equal((await run('DELETE', url, 'owner')).status, 409);
  used = false;
  assert.equal((await run('DELETE', url, 'owner')).status, 204);
});

test('avatars require a public profile reference and cannot be deleted while in use', async t => {
  let visible = false;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url === env.REACT_APP_HASURA_URL) {
      const { query, variables } = JSON.parse(options.body);
      if (query.includes('PhotoOwner')) {
        return Response.json({ data: { users: [{ user_id: options.headers.Authorization === 'Bearer owner' ? 7 : 9 }] } });
      }
      assert.match(query, /users.*avatar_url/);
      assert.match(variables.url, /^\/api\/photo\?id=avatar-/);
      return Response.json({ data: { users: visible ? [{}] : [], presents: [{}] } });
    }
    if (!options.body) return new Response(jpeg);
    return Response.json({ public_id: options.body.get('public_id'), type: 'authenticated' });
  });
  const response = await run('POST', '/api/photo?kind=avatar', 'owner', jpeg);
  const { url } = await response.json();
  assert.match(url, /^\/api\/photo\?id=avatar-[a-f0-9]{24}-[a-f0-9]{32}$/);
  assert.equal((await run('GET', url)).status, 404);
  visible = true;
  assert.equal((await run('GET', url)).status, 200);
  assert.equal((await run('DELETE', url, 'owner')).status, 409);
  visible = false;
  assert.equal((await run('DELETE', url, 'other')).status, 403);
  assert.equal((await run('DELETE', url, 'owner')).status, 204);
});
