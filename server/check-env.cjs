const { REACT_APP_CLERK_PUBLISHABLE_KEY: key, REACT_APP_HASURA_URL: hasura,
  PRESENTS_PORTFOLIO, SITE_ID, URL: siteUrl } = process.env;

if (PRESENTS_PORTFOLIO === 'true') {
  if (SITE_ID !== '97594bc9-7cb6-4448-b5ed-31ace737ce2e' ||
      siteUrl !== 'https://mypresents.netlify.app') {
    throw Error('Portfolio mode is restricted to the mypresents Netlify site.');
  }
  if (!key?.startsWith('pk_test_') ||
      Buffer.from(key.slice(8), 'base64').toString() !== 'natural-bat-79.clerk.accounts.dev$') {
    throw Error('The portfolio site must use the same Clerk instance as the importer.');
  }
} else if (!key?.startsWith('pk_live_')) {
  throw Error('Set a production Clerk publishable key in Netlify.');
}
if (!hasura?.startsWith('https://')) throw Error('Set REACT_APP_HASURA_URL in Netlify.');
