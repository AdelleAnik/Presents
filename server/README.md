# Product links

Run `npm start` in front-end with Node 22.13+. Open http://localhost:3000.
The development server registers POST /api/product via server/setupProxy.cjs.
The separate Puppeteer service is not needed. Restart after editing server code.

Paste a public HTTPS product link into Add a Gift. The server reads HTML without
cookies or scripts. It follows up to five redirects, accepts public IPv4 endpoints,
and limits decoded HTML to 6 MiB. Review the suggested price in CAD. Missing
currency, region, variants and discounts can affect the result. Explicit foreign
currencies leave the price blank. The user chooses the category and confirms saving.

Run `node --test server/product.test.js` for the parser tests and
`npm test -- --run` for the UI tests.

Netlify deploys netlify/functions/product.mjs at /api/product. Set
REACT_APP_CLERK_PUBLISHABLE_KEY in both Builds and Functions, and
REACT_APP_HASURA_URL in Builds. Use a production Clerk instance. Verify
the Hasura issuer, JWT template, OAuth settings and existing profile mappings
before switching traffic. The function checks the session token and origin.

Run npm run build:functions before a manual preview deploy. The generated .netlify-bundle directory contains the self-contained function.

The portfolio demo shares the local Hasura database. Set PRESENTS_PORTFOLIO=true
in the production and deploy-preview contexts of the portfolio site with its
matching development Clerk instance. The importer accepts the exact review URL
for preview builds and the main URL for production builds. Manual demo builds
also support https://demo--mypresents.netlify.app. Normal builds require live keys.

## Gift photos

Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in
.env.local for Vite and in the Netlify Functions environment for deployments.
The function also needs REACT_APP_HASURA_URL at runtime. Keep credentials
out of the client bundle. Restart Vite after changing the local values.

The form sends a resized JPEG to /api/photo only on save. Cloudinary stores
an authenticated asset. Hasura stores a relative photo URL in presents.image_url.
The server uses the owner's Hasura token for uploads and deletion. Public reads
depend on the anonymous role filtering presents by is_public and allowing
image_url in queries. Keep those permissions in place.

Cleanup after failed saves, replacement and deletion is best effort. A dropped
connection or deletion outside the app may leave an orphaned Cloudinary asset.
