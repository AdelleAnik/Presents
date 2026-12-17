import React from 'react';

const choices = { owner: 'user_Owner', other: 'user_Other', visitor: null };
const requested = new URLSearchParams(location.search).get('qa');
if (Object.hasOwn(choices, requested)) sessionStorage.setItem('presents-qa-role', requested);
const role = sessionStorage.getItem('presents-qa-role') || 'owner';
const subject = choices[role];
const getToken = async () => subject ? 'qa-' + subject : null;
const profile = { unsafeMetadata: {} };

export const ClerkProvider = ({ children }) => children;
export const useAuth = () => ({ getToken, isLoaded: true, isSignedIn: !!subject, sessionId: subject });
export const useUser = () => ({ isLoaded: true, user: subject ? profile : null });
export const SignedIn = ({ children }) => subject ? children : null;
export const SignedOut = ({ children }) => subject ? null : children;
export const SignIn = () => <a href="/dashboard?qa=owner">Use synthetic owner</a>;
export const SignUp = SignIn;
export const UserButton = () => <a href="/__qa/">QA controls</a>;
UserButton.MenuItems = () => null;
UserButton.Action = () => null;
