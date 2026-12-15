const key = process.env.REACT_APP_CLERK_PUBLISHABLE_KEY;
if (!key?.startsWith('pk_live_')) throw Error('Set a production Clerk publishable key in Netlify.');
if (!process.env.REACT_APP_HASURA_URL?.startsWith('https://')) throw Error('Set REACT_APP_HASURA_URL in Netlify.');
