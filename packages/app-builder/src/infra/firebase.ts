import { type AppConfig } from '@app-builder/models/app-config';
import { type FirebaseApp, initializeApp } from 'firebase/app';
import {
  type Auth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  getAuth,
  getMultiFactorResolver,
  multiFactor,
  OAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  TotpMultiFactorGenerator,
} from 'firebase/auth';

export type FirebaseClientWrapper = {
  app: FirebaseApp;
  clientAuth: Auth;
  isFirebaseEmulator: boolean;
  googleAuthProvider: GoogleAuthProvider;
  microsoftAuthProvider: OAuthProvider;
  signInWithOAuth: typeof signInWithPopup;
  signInWithEmailAndPassword: typeof signInWithEmailAndPassword;
  createUserWithEmailAndPassword: typeof createUserWithEmailAndPassword;
  sendEmailVerification: typeof sendEmailVerification;
  sendPasswordResetEmail: typeof sendPasswordResetEmail;
  logout: typeof signOut;
  multiFactor: typeof multiFactor;
  totpGenerator: typeof TotpMultiFactorGenerator;
  getMultiFactorResolver: typeof getMultiFactorResolver;
  EmailAuthProvider: typeof EmailAuthProvider;
  reauthenticateWithCredential: typeof reauthenticateWithCredential;
  reauthenticateWithPopup: typeof reauthenticateWithPopup;
};

/**
 * Firebase's popup/redirect flow calls `window.open` internally with a fixed
 * feature string and offers no way to set `left`/`top`, so the OS places the
 * popup on the "main" display. Patching `window.open` around the call lets us
 * position the popup on the same screen as the current window.
 */
function withPopupOnCurrentScreen<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  return (...args: A): R => {
    if (typeof window === 'undefined') return fn(...args);
    const originalOpen = window.open.bind(window);
    window.open = (url?: string | URL, target?: string, features?: string) => {
      const width = 500;
      const height = 650;
      // `availLeft`/`availTop` (screen origin in the global desktop coordinate space)
      // are supported by all major browsers but missing from TS's Screen type.
      const screenOrigin = window.screen as Screen & { availLeft?: number; availTop?: number };
      const left = Math.round((screenOrigin.availLeft || 0) + window.screenX + (window.outerWidth - width) / 2);
      const top = Math.round((screenOrigin.availTop || 0) + window.screenY + (window.outerHeight - height) / 2);
      const positioned = `${features ? `${features},` : ''}width=${width},height=${height},left=${left},top=${top}`;
      return originalOpen(url, target, positioned);
    };
    try {
      return fn(...args);
    } finally {
      window.open = originalOpen;
    }
  };
}

export function initializeFirebaseClient(config: AppConfig['auth']['firebase']): FirebaseClientWrapper {
  const app = initializeApp({
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
  });

  const clientAuth = getAuth(app);

  if (config.isEmulator) {
    connectAuthEmulator(clientAuth, config.emulatorUrl, {
      disableWarnings: process.env.NODE_ENV !== 'production',
    });
  }

  const googleAuthProvider = new GoogleAuthProvider();
  googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

  const microsoftAuthProvider = new OAuthProvider('microsoft.com');

  return {
    app,
    clientAuth,
    isFirebaseEmulator: config.isEmulator,
    googleAuthProvider,
    microsoftAuthProvider,
    signInWithOAuth: withPopupOnCurrentScreen(signInWithPopup),
    signInWithEmailAndPassword: signInWithEmailAndPassword,
    createUserWithEmailAndPassword: createUserWithEmailAndPassword,
    sendEmailVerification: sendEmailVerification,
    sendPasswordResetEmail: sendPasswordResetEmail,
    logout: signOut,
    multiFactor: multiFactor,
    totpGenerator: TotpMultiFactorGenerator,
    getMultiFactorResolver: getMultiFactorResolver,
    EmailAuthProvider: EmailAuthProvider,
    reauthenticateWithCredential: reauthenticateWithCredential,
    reauthenticateWithPopup: withPopupOnCurrentScreen(reauthenticateWithPopup),
  };
}
