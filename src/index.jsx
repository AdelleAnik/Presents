import { appearance, localization } from './clerkTheme';
import React, { useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ApolloProvider } from '@apollo/client';
import { ClerkProvider, useAuth } from '@clerk/clerk-react';
import { createApolloClient } from './apolloClient';

const clerkPubKey = import.meta.env.REACT_APP_CLERK_PUBLISHABLE_KEY;
if (!clerkPubKey) throw new Error('Missing Publishable Key');

function ApolloWithAuth({ children }) {
  const { getToken, isLoaded, isSignedIn, sessionId } = useAuth();

  if (!isLoaded) return null;
  return (
    <SessionApollo key={sessionId || "anonymous"} getToken={getToken} isSignedIn={isSignedIn}>
      {children}
    </SessionApollo>
  );
}

function SessionApollo({ getToken, isSignedIn, children }) {
  const client = useMemo(
    () => createApolloClient({ getToken, isSignedIn }),
    [getToken, isSignedIn]
  );


  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}

const root = createRoot(document.getElementById('root'));
root.render(
  <ClerkProvider publishableKey={clerkPubKey} appearance={appearance} localization={localization}>
    <ApolloWithAuth>
      <App />
    </ApolloWithAuth>
  </ClerkProvider>
);
