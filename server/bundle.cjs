const preview = process.env.CONTEXT === 'deploy-preview';
const review = process.env.REVIEW_ID;
if (preview && !/^\d+$/.test(review)) throw Error('Missing Netlify review ID');
const portfolioOrigin = preview
  ? `https://deploy-preview-${review}--mypresents.netlify.app`
  : 'https://mypresents.netlify.app';

require('esbuild').buildSync({
  entryPoints: ['netlify/functions/product.mjs', 'netlify/functions/photo.mjs'],
  bundle: true,
  define: {
    'process.env.PRESENTS_PORTFOLIO_ORIGIN': JSON.stringify(
      process.env.PRESENTS_PORTFOLIO === 'true' ? portfolioOrigin : ''
    ),
  },
  platform: 'node',
  format: 'esm',
  target: 'node22',
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  outdir: '.netlify-bundle',
  outExtension: { '.js': '.mjs' },
});
