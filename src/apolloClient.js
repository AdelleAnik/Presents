import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client';
import { onError } from '@apollo/client/link/error';
import { describeClaimsError } from './utils/describeClaimsError';
import { setContext } from '@apollo/client/link/context';

export function createApolloClient({ getToken, isSignedIn }) {
  const uri = process.env.REACT_APP_HASURA_URL;
  if (!uri) throw new Error('Missing REACT_APP_HASURA_URL');

  const auth = setContext(async (_, { headers = {}, publicProfile }) => {
    if (!isSignedIn || publicProfile) {
      return { headers: { ...headers, 'x-hasura-role': 'anonymous' } };
    }
    const token = await getToken({ template: 'hasura' });
    if (!token) throw new Error('Missing Clerk token for Hasura');
    return { headers: { ...headers, Authorization: 'Bearer ' + token } };
  });

  const diagnostics = onError(({ graphQLErrors, operation }) => {
    if (process.env.NODE_ENV !== 'development') return;
    for (const error of graphQLErrors || []) {
      if (error.extensions?.code === 'jwt-invalid-claims') {
        const header = operation.getContext().headers?.Authorization;
        error.extensions.hint = describeClaimsError(header?.slice(7));
      }
    }
  });

  return new ApolloClient({
    link: auth.concat(diagnostics).concat(new HttpLink({ uri })),
    cache: new InMemoryCache(),
  });
}
