const express = require('express');
const { download } = require('../server/product');

module.exports = function setup(app) {
  let active = 0;
  app.post('/api/product', express.json({ limit: '8kb' }), async (req, res) => {
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host) ||
        req.headers.origin !== 'http://' + req.headers.host || !req.is('application/json')) {
      return res.sendStatus(403);
    }
    if (active >= 3) return res.sendStatus(429);
    if (typeof req.body?.url !== 'string') return res.sendStatus(400);
    active++;
    try {
      const result = await download(req.body.url, AbortSignal.timeout(12000));
      res.set('Cache-Control', 'no-store').json(result);
    } catch {
      res.sendStatus(422);
    } finally {
      active--;
    }
  });
};
