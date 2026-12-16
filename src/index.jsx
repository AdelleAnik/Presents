import ThemeSettings from "./themes/ThemeSettings";
import { appearance, localization } from './clerkTheme';
import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ApolloProvider } from '@apollo/client';
import { ClerkProvider, useAuth, useUser } from '@clerk/clerk-react';
import { createApolloClient } from './apolloClient';

const clerkPubKey = import.meta.env.REACT_APP_CLERK_PUBLISHABLE_KEY;
if (!clerkPubKey) throw new Error('Missing Publishable Key');

function ApolloWithAuth({ children, onAppearance }) {
  const { getToken, isLoaded, isSignedIn, sessionId } = useAuth();

  const { user, isLoaded: userLoaded } = useUser();
  if (!isLoaded || !userLoaded) return null;
  return (
    <SessionApollo key={sessionId || "anonymous"} getToken={getToken} isSignedIn={isSignedIn}>
      <ThemeSettings user={user} onAppearance={onAppearance}>{children}</ThemeSettings>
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

function Services() {
  const [current, setCurrent] = useState({});
  const { colors, dark } = current;
  const themedAppearance = useMemo(() => !colors ? appearance : ({
    ...appearance,
    variables: {
      ...appearance.variables, colorPrimary: colors.primary, colorText: colors.text,
      colorBackground: colors.surface, colorInputBackground: colors.surface,
      colorInputText: colors.text, colorTextOnPrimaryBackground: colors.surface,
      colorTextSecondary: dark ? '#dbd7e2' : '#605969',
    },
  }), [colors, dark]);
  return (
    <ClerkProvider publishableKey={clerkPubKey} appearance={themedAppearance} localization={localization}>
      <ApolloWithAuth onAppearance={setCurrent}>
        <App />
      </ApolloWithAuth>
    </ClerkProvider>
  );
}

createRoot(document.getElementById('root')).render(
  <Services />
);
