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

Netlify deploys netlify/functions/product.mjs at /api/product. Set
REACT_APP_CLERK_PUBLISHABLE_KEY in both Builds and Functions, and
REACT_APP_HASURA_URL in Builds. Use a production Clerk instance. Verify
the Hasura issuer, JWT template, OAuth settings and existing profile mappings
before switching traffic. The function checks the session token and origin.

Run npm run build:functions before a manual preview deploy. The generated .netlify-bundle directory contains the self-contained function.

The portfolio demo shares the local Hasura database. Set PRESENTS_PORTFOLIO=true
only for a manual demo build with the matching development Clerk instance.
This allows the demo issuer on https://mypresents.netlify.app as well as
https://demo--mypresents.netlify.app. Normal production builds require live keys.
