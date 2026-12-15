# Product links

Run `npm start` in front-end with Node 22. Open http://localhost:3000.
The development server registers POST /api/product via src/setupProxy.js.
The separate Puppeteer service is not needed. Restart after editing server code.

Paste a public HTTPS product link into Add a Gift. The server reads HTML without
cookies or scripts. It follows up to five redirects, accepts public IPv4 endpoints,
and limits decoded HTML to 6 MiB. Review the suggested price in CAD. Missing
currency, region, variants and discounts can affect the result. Explicit foreign
currencies leave the price blank. The user chooses the category and confirms saving.

Run `node --test server/product.test.js` for the parser tests and
`npm test -- --watchAll=false` for the UI tests.

A static production build does not include the endpoint. To deploy, run the
server module behind a same-origin authenticated API with request limits, a
production origin check and restricted outbound access. The local middleware
only accepts localhost or 127.0.0.1 origins. Do not expose the development server.
