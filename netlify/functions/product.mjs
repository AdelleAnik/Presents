import { createRemoteJWKSet, jwtVerify } from 'jose';
import product from '../../server/product.js';

export const config = {
  path: '/api/product',
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};

// A normal production bundle only accepts the live issuer on the main domain.
const demoOrigin = 'https://demo--mypresents.netlify.app';
const keysets = new Map();
export default async function handler(request) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const origin = new URL(request.url).origin;
  if (request.headers.get('origin') !== origin) return new Response(null, { status: 403 });
  const key = process.env.REACT_APP_CLERK_PUBLISHABLE_KEY;
  const demo = origin === demoOrigin || (process.env.PRESENTS_PORTFOLIO === 'true' &&
    origin === 'https://mypresents.netlify.app');
  if (!demo && !key?.startsWith('pk_live_')) return new Response(null, { status: 503 });
  const issuer = demo ? 'https://natural-bat-79.clerk.accounts.dev' : 'https://' + Buffer.from(key.slice(8), 'base64').toString().slice(0, -1);
  try {
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw Error();
    if (!keysets.has(issuer)) keysets.set(issuer, createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer)));
    const keys = keysets.get(issuer);
    const { payload } = await jwtVerify(token, keys, {
      issuer, algorithms: ['RS256'], requiredClaims: ['exp', 'sub', 'sid', 'azp']
    });
    if (payload.azp !== origin) throw Error();
  } catch {
    return new Response(null, { status: 401 });
  }
  try {
    const body = await request.text();
    if (body.length > 8192) return new Response(null, { status: 413 });
    const { url } = JSON.parse(body);
    if (typeof url !== 'string') throw Error();
    const data = await product.download(url, AbortSignal.timeout(12000));
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response(null, { status: 422 });
  }
}
