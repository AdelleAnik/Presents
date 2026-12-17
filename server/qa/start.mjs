import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import react from '@vitejs/plugin-react';
import { createServer } from 'vite';
import metadataTools from '../sql/category-visibility-metadata.cjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const port = 4317;
const origin = 'http://127.0.0.1:' + port;
const network = 'presents-manual-qa-' + randomUUID().slice(0, 8);
const database = network + '-pg';
const hasura = network + '-hasura';
const dbPassword = randomUUID();
const secret = randomUUID();
const owners = new Map([['Bearer qa-user_Owner', 'user_Owner'], ['Bearer qa-user_Other', 'user_Other']]);
const photos = new Map();
const photoEvents = [];
let discardSaveResponse = false;
let lockProcess;
let vite;
let closing;

const docker = (args, input) => execFileSync('docker', args, {
  input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], timeout: 20_000,
}).trim();
const dockerAsync = promisify(execFile);
const psql = ['exec', '-i', database, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres'];
const sql = input => docker(psql, input);
const script = name => readFileSync(join(here, '../sql', name + '.sql'), 'utf8');

async function until(check) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if (await check()) return; } catch { /* wait for readiness */ }
    await delay(500);
  }
  throw Error('Disposable service did not become ready');
}

function wgetArgs(path, body, headers) {
  return ['exec', database, 'wget', '-qO', '-', '-T', '10',
    ...Object.entries(headers).map(([key, value]) => '--header=' + key + ': ' + value),
    ...(body === undefined ? [] : ['--post-data=' + body]),
    'http://' + hasura + ':8080' + path];
}

function metadata(body) {
  return JSON.parse(docker(wgetArgs('/v1/metadata', JSON.stringify(body), {
    'content-type': 'application/json', 'x-hasura-admin-secret': secret,
  })));
}

function installMetadata() {
  const owner = { clerk_id: { _eq: 'X-Hasura-User-Id' } };
  const giftOwner = { owner_profile: owner };
  const columns = ['category', 'name', 'description', 'price', 'url', 'image_url', 'is_public'];
  const readable = [...columns, 'id', 'created_at'];
  const fixtureMetadata = { version: 3, sources: [{
    name: 'default', kind: 'postgres',
    configuration: { connection_info: { database_url: { from_env: 'QA_DATABASE_URL' }, isolation_level: 'read-committed' } },
    tables: [
      { table: { schema: 'public', name: 'users' },
        array_relationships: [{ name: 'owner', using: { foreign_key_constraint_on: {
          table: { schema: 'public', name: 'presents' }, column: 'owner_id',
        } } }],
        select_permissions: [
          { role: 'user', permission: { columns: ['user_id', 'username', 'display_name', 'avatar_url'], filter: owner } },
          { role: 'anonymous', permission: { columns: ['username', 'display_name', 'avatar_url'], filter: {} } },
        ],
        insert_permissions: [{ role: 'user', permission: { columns: ['username', 'display_name'], check: owner, set: { clerk_id: 'x-hasura-user-id' } } }],
        update_permissions: [{ role: 'user', permission: { columns: ['username', 'display_name'], filter: owner, check: owner } }],
      },
      { table: { schema: 'public', name: 'presents' },
        object_relationships: [{ name: 'owner_profile', using: { foreign_key_constraint_on: 'owner_id' } }],
        select_permissions: [
          { role: 'user', permission: { columns: [...readable, 'category_hidden'], filter: giftOwner } },
          { role: 'anonymous', permission: { columns: readable,
            filter: { is_public: { _eq: true }, category_hidden: { _eq: false } } } },
        ],
        insert_permissions: [{ role: 'user', permission: { columns: [...columns, 'owner_id'], check: giftOwner } }],
        update_permissions: [{ role: 'user', permission: { columns: [...columns, 'category_hidden'], filter: giftOwner, check: giftOwner } }],
        delete_permissions: [{ role: 'user', permission: { filter: giftOwner } }],
      },
    ],
  }] };
  const exported = metadata({ type: 'export_metadata', version: 2, args: {} });
  const result = metadata(metadataTools.categoryVisibilityMetadata({ ...exported, metadata: fixtureMetadata }, 'default', 'up'));
  assert.equal(result.is_consistent, true);
}

async function shutdown() {
  if (closing) return closing;
  closing = (async () => {
    try { await vite?.close(); } finally {
      lockProcess?.kill();
      for (const name of [hasura, database]) {
        try { docker(['rm', '-f', '-v', name]); } catch { /* service never started */ }
      }
      try { docker(['network', 'rm', network]); } catch { /* network never started */ }
    }
  })();
  return closing;
}

function reply(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function readBody(req, limit) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limit) throw Error('Oversized QA request');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function graph(body, owner) {
  const headers = { 'content-type': 'application/json', 'x-hasura-admin-secret': secret,
    'x-hasura-role': owner ? 'user' : 'anonymous' };
  if (owner) headers['x-hasura-user-id'] = owner;
  const { stdout } = await dockerAsync('docker', wgetArgs('/v1/graphql', body, headers), {
    timeout: 12_000, maxBuffer: 2_000_000,
  });
  return JSON.parse(stdout);
}

function holdOwnerLock() {
  if (lockProcess) return;
  lockProcess = spawn('docker', psql, { stdio: ['pipe', 'ignore', 'ignore'] });
  lockProcess.stdin.on('error', () => {});
  lockProcess.once('close', () => { lockProcess = undefined; });
  lockProcess.stdin.end('BEGIN; SELECT public.lock_presents_owner(1); SELECT pg_sleep(18); ROLLBACK;');
}

function controls() {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>MyPresents isolated QA</title>
  <h1>MyPresents isolated QA</h1><ul>
  <li><a href="/dashboard?qa=owner">Owner dashboard</a></li>
  <li><a href="/dashboard?qa=other">Other owner dashboard</a></li>
  <li><a href="/u/qa-owner?qa=visitor">Anonymous owner profile</a></li>
  <li><a href="/__qa/photos">In-memory photo activity</a></li></ul>
  <form method="post" action="/__qa/lock"><button>Hold owner lock for 18 seconds</button></form>
  <form method="post" action="/__qa/drop-save"><button>Drop the next successful gift save response</button></form>
  <form method="post" action="/__qa/stop"><button>Stop QA and discard fixtures</button></form></html>`;
}

function qaRoutes(server) {
  server.middlewares.use(async (req, res, next) => {
    const url = new URL(req.url, origin);
    if (req.headers.host !== '127.0.0.1:' + port) return reply(res, 403, {});
    if (!url.pathname.startsWith('/__qa/')) res.setHeader('Content-Security-Policy',
      "default-src 'self'; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; frame-ancestors 'none'; form-action 'self'");
    else res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; form-action 'self'");
    if (req.method !== 'GET' && req.headers.origin !== origin) return reply(res, 403, {});
    const owner = owners.get(req.headers.authorization);
    try {
      if (url.pathname === '/__qa/graphql' && req.method === 'POST') {
        const payload = JSON.parse((await readBody(req, 12000)).toString());
        const result = await graph(JSON.stringify(payload), req.headers['x-hasura-role'] === 'anonymous' ? null : owner);
        if (owner === 'user_Owner' && discardSaveResponse && !result.errors &&
            ['AddPresent', 'UpdatePresent'].includes(payload.operationName)) {
          discardSaveResponse = false;
          return res.destroy();
        }
        return reply(res, 200, result);
      }
      if (url.pathname === '/api/photo') {
        if (req.method === 'POST' && owner && req.headers['content-type'] === 'image/jpeg') {
          const key = (owner === 'user_Owner' ? 'a' : 'b').repeat(24) + '-' + randomUUID().replaceAll('-', '');
          photos.set(key, { owner, bytes: await readBody(req, 2 * 1024 * 1024) });
          photoEvents.push({ action: 'upload', key });
          return reply(res, 200, { url: '/api/photo?id=' + key });
        }
        const key = url.searchParams.get('id');
        const photo = photos.get(key);
        if (!photo) return reply(res, 404, {});
        const query = 'query FixturePhoto($url: String!) { presents(where: {image_url: {_eq: $url}}, limit: 1) { id } }';
        if ((req.method === 'GET' && photo.owner !== owner) || req.method === 'DELETE') {
          const result = await graph(JSON.stringify({ query, variables: { url: '/api/photo?id=' + key } }),
            req.method === 'DELETE' ? owner : null);
          if (!Array.isArray(result.data?.presents)) return reply(res, 502, {});
          if (req.method === 'GET' && !result.data.presents.length) return reply(res, 404, {});
          if (req.method === 'DELETE') {
            if (photo.owner !== owner) return reply(res, 403, {});
            if (result.data.presents.length) return reply(res, 409, {});
            photos.delete(key);
            photoEvents.push({ action: 'delete', key });
            return reply(res, 204);
          }
        }
        if (req.method !== 'GET') return reply(res, 405, {});
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        return res.end(photo.bytes);
      }
      if (url.pathname === '/api/product') return reply(res, 503, {});
      if (url.pathname === '/__qa/photos') return reply(res, 200, { events: photoEvents, stored: [...photos.keys()] });
      if (url.pathname === '/__qa/' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(controls());
      }
      if (req.method === 'POST' && url.pathname.startsWith('/__qa/')) {
        if (url.pathname === '/__qa/lock') holdOwnerLock();
        else if (url.pathname === '/__qa/drop-save') discardSaveResponse = true;
        else if (url.pathname === '/__qa/stop') {
          res.once('finish', () => { void shutdown(); });
          return reply(res, 200, { status: 'Stopping isolated QA' });
        } else return reply(res, 404, {});
        return reply(res, 200, { status: url.pathname === '/__qa/lock'
          ? 'Owner lock requested for 18 seconds. Submit from your other owner tab now.'
          : 'Next successful QA owner gift save response will be dropped.' });
      }
      if (url.pathname.startsWith('/__qa/')) return reply(res, 404, {});
      return next();
    } catch {
      return reply(res, 502, { error: 'Disposable QA request failed' });
    }
  });
}

try {
  docker(['network', 'create', '--internal', network]);
  docker(['run', '-d', '--pull=never', '--network', network, '--name', database,
    '-e', 'POSTGRES_PASSWORD=' + dbPassword, 'postgres:16-alpine']);
  await until(() => sql('SELECT 1;') === '1');
  sql(readFileSync(join(here, 'fixtures.sql'), 'utf8') + '\n' + script('category-visibility')
    + "\nUPDATE public.presents SET category_hidden = true WHERE category = 'Hidden';"
    + '\nBEGIN;\n' + script('atomic-category-visibility') + '\nCOMMIT;');
  const dbUrl = `postgres://postgres:${dbPassword}@${database}:5432/postgres`;
  docker(['run', '-d', '--pull=never', '--network', network, '--name', hasura,
    '-e', 'HASURA_GRAPHQL_ENABLE_TELEMETRY=false', '-e', 'HASURA_GRAPHQL_ADMIN_SECRET=' + secret,
    '-e', 'HASURA_GRAPHQL_METADATA_DATABASE_URL=' + dbUrl, '-e', 'QA_DATABASE_URL=' + dbUrl,
    'hasura/graphql-engine:v2.48.5']);
  await until(() => docker(wgetArgs('/healthz', undefined, {})) === 'OK');
  installMetadata();
  vite = await createServer({
    root, configFile: false, envDir: false, envPrefix: [],
    define: {
      'import.meta.env.REACT_APP_HASURA_URL': JSON.stringify('/__qa/graphql'),
      'import.meta.env.REACT_APP_CLERK_PUBLISHABLE_KEY': JSON.stringify('synthetic-qa-key'),
    },
    resolve: { alias: { '@clerk/clerk-react': join(here, 'clerk-fixture.jsx') } },
    plugins: [react(), { name: 'local-qa-fixtures', configureServer: qaRoutes }],
    server: { host: '127.0.0.1', port, strictPort: true, hmr: false, cors: false,
      fs: { deny: ['.env*', '**/.env*', '*.{crt,pem}', '**/.git/**'] } },
  });
  await vite.listen();
  console.log('Isolated MyPresents QA ready at ' + origin + '/__qa/');
  console.log('Disposable Docker scope: ' + network);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void shutdown(); });
} catch (error) {
  // Docker errors can embed generated runtime credentials in their command.
  console.error('Could not start isolated QA: ' + (error.status !== undefined ? 'Docker/SQL command failed' : error.message));
  await shutdown();
  process.exitCode = 1;
}
