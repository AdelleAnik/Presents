require('esbuild').buildSync({
  entryPoints: ['netlify/functions/product.mjs'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  outfile: '.netlify-bundle/product.mjs',
});
