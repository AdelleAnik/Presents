const cheerio = require('cheerio/slim');
const dns = require('node:dns').promises;
const https = require('node:https');
const ipaddr = require('ipaddr.js');
const zlib = require('node:zlib');
const { addAbortSignal } = require('node:stream');

function storeUrl(value, base) {
  const url = new URL(value, base);
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      url.hostname.startsWith('[') || ipaddr.isValid(url.hostname) || !url.hostname.includes('.')) {
    throw new Error('Invalid store URL');
  }
  url.hash = '';
  return url;
}

function checkAddress(address) {
  if (ipaddr.parse(address).range() !== 'unicast') throw new Error('Invalid destination');
}

// Pin each connection to the checked public address, including after redirects.
async function download(value, signal) {
  let url = storeUrl(value);
  for (let hop = 0; hop < 6; hop++) {
    const { address } = await dns.lookup(url.hostname, { family: 4 });
    checkAddress(address);
    signal.throwIfAborted();
    const response = await new Promise((resolve, reject) => {
      https.get(url, {
        agent: false, signal, family: 4,
        lookup: (_, options, done) => done(null, address, 4),
        headers: { Accept: 'text/html', 'Accept-Language': 'en-CA,en;q=0.9', 'Accept-Encoding': 'gzip, deflate, br' },
      }, resolve).on('error', reject);
    });
    const headers = response.headers;
    if ([301, 302, 303, 307, 308].includes(response.statusCode) && headers.location) {
      response.destroy();
      url = storeUrl(headers.location, url);
      continue;
    }
    if (response.statusCode !== 200 || !/^text\/html/i.test(headers['content-type'])) {
      response.destroy();
      throw new Error('Unavailable');
    }
    const chunks = [];
    let size = 0;
    const encoding = headers['content-encoding'];
    const decoder = encoding === 'gzip' ? zlib.createGunzip() :
      encoding === 'br' ? zlib.createBrotliDecompress() :
      encoding === 'deflate' ? zlib.createInflate() : null;
    const stream = decoder ? response.pipe(addAbortSignal(signal, decoder)) : response;
    if (decoder) response.on('error', error => decoder.destroy(error));
    try {
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > 6 * 1024 * 1024) throw new Error('Page too large');
        chunks.push(chunk);
      }
      return extract(Buffer.concat(chunks).toString('utf8'), url);
    } finally {
      response.destroy();
    }
  }
  throw new Error('Too many redirects');
}

function amount(value) {
  const match = String(value ?? '').match(/\d[\d.,\s\u00a0]*/);
  if (!match) return '';
  let raw = match[0].replace(/\s/g, '');
  if (/[.,]\d{1,2}$/.test(raw)) raw = raw.replace(/[.,](\d{1,2})$/, '#$1');
  raw = raw.replace(/[.,]/g, '').replace('#', '.');
  return Number.isFinite(Number(raw)) ? raw : '';
}

function extract(html, url) {
  const $ = cheerio.load(html);
  const meta = key => $('meta[property="' + key + '"],meta[name="' + key + '"]').first().attr('content');
  const first = v => Array.isArray(v) ? v[0] : v;
  let product;
  for (const script of $('script[type="application/ld+json"]').toArray()) {
    let data;
    try { data = JSON.parse($(script).text()); } catch { continue; }
    const nodes = [data].flat().flatMap(n => [n, n?.['@graph'], n?.mainEntity].flat());
    product = nodes.find(n => [n?.['@type']].flat().includes('Product'));
    if (product) break;
  }
  const offer = first(product?.offers);
  const img = first(product?.image);
  const amazon = /(^|\.)amazon\.(ca|com|co\.uk)$/.test(url.hostname);
  const title = $('#productTitle').text() || product?.name || meta('og:title') || meta('twitter:title') ||
    $('[itemprop="name"]').first().text() || (offer || meta('product:price:amount') ? $('title').text() : '');
  const name = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 250);
  const source = $('#landingImage').attr('data-old-hires') || $('#landingImage').attr('src') ||
    img?.url || img?.contentUrl || img || meta('og:image:secure_url') || meta('og:image') ||
    meta('twitter:image') || $('img[itemprop="image"]').first().attr('src');
  let image_url = '';
  if (typeof source === 'string' && source.trim() && !source.startsWith('data:')) {
    try { image_url = storeUrl(source, url).href; } catch { /* optional */ }
  }
  const priceNode = $('[itemprop="price"]').first();
  const raw = offer?.price ?? offer?.lowPrice ?? first(offer?.priceSpecification)?.price ??
    meta('product:price:amount') ?? meta('og:price:amount') ?? priceNode.attr('content') ??
    ($('#corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen, #corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen, #priceblock_ourprice').first().text() || priceNode.text());
  const currency = String(offer?.priceCurrency || meta('product:price:currency') ||
    $('[itemprop="priceCurrency"]').first().attr('content') || (amazon && !url.hostname.endsWith('.ca') ? 'foreign' : '')).toUpperCase();
  const price = currency && currency !== 'CAD' ? '' : amount(raw);
  if (!name && !price) throw new Error('No product information');
  return { name, image_url, price, currency };
}

module.exports = { download, extract, storeUrl, checkAddress };
