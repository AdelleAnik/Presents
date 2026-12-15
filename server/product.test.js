const test = require('node:test');
const assert = require('node:assert/strict');
const { extract, storeUrl, checkAddress } = require('./product');
const url = 'https://example.com/store/p';

test('structured product, relative image, decimal comma', () => {
  const html = '<script type="application/ld+json">' + JSON.stringify({
    '@graph': [{ '@type': 'Product', name: 'Serum', image: [{ url: '/serum.jpg' }],
      offers: [{ price: '24,99', priceCurrency: 'CAD' }] }],
  }) + '</script>';
  assert.deepEqual(extract(html, url), { name: 'Serum', image_url: 'https://example.com/serum.jpg', price: '24.99', currency: 'CAD' });
});

test('non-CAD prices are not copied as CAD', () => {
  const html = '<meta property="og:title" content="Hat &amp; scarf"><meta property="product:price:amount" content="55"><meta property="product:price:currency" content="USD">';
  assert.equal(extract(html, url).name, 'Hat & scarf');
  assert.equal(extract(html, url).price, '');
});

test('Amazon Canada price and image', () => {
  const html = '<span id="productTitle"> Serum </span><img id="landingImage" src="/p.jpg"><div id="corePrice_feature_div"><span class="a-price"><span class="a-offscreen">$24.99</span></span></div>';
  const result = extract(html, 'https://www.amazon.ca/dp/example');
  assert.equal(result.price, '24.99');
  assert.equal(result.image_url, 'https://www.amazon.ca/p.jpg');
});

test('rejects unavailable products and unsupported destinations', () => {
  assert.throws(() => extract('<title>Unavailable</title>', url));
  for (const host of ['http://example.com', 'https://localhost', 'https://127.0.0.1', 'https://example.com:8080']) {
    assert.throws(() => storeUrl(host));
  }
  for (const address of ['127.0.0.1', '10.0.0.1', '169.254.169.254']) assert.throws(() => checkAddress(address));
});
