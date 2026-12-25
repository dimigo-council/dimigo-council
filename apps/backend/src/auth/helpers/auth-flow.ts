export type AuthPurpose = 'signup' | 'login';

/** How long a started Google sign-in, and its state cookie, stays valid. */
export const OAUTH_LIFETIME_MS = 10 * 60 * 1000;
