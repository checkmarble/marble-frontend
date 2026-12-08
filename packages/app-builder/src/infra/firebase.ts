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
function withPopupOnCurrentScreen<A extends unknown[], R>(
  fn: (...args: A) => R,
  popupUrlHosts: (string | undefined)[],
): (...args: A) => R {
  return (...args: A): R => {
    if (typeof window === 'undefined') return fn(...args);
    const originalOpen = window.open;
    // Firebase only calls `window.open` after several awaits inside
    // signInWithPopup/reauthenticateWithPopup, so the patch must stay installed
    // until the returned promise settles, not just for the synchronous call.
    const patchedOpen = (url?: string | URL, target?: string, features?: string) => {
      // Only reposition Firebase's own auth popup; leave any other window.open
      // (e.g. release-notes links) untouched while the patch is installed.
      // Compare on `host` (not `hostname`) so emulator URLs with a port
      // (e.g. localhost:9099) still match.
      const hosts = new Set(popupUrlHosts.filter((h): h is string => h != null));
      let isFirebasePopup = false;
      try {
        isFirebasePopup = typeof url === 'string' && hosts.has(new URL(url).host);
      } catch {
        isFirebasePopup = false;
      }
      if (!isFirebasePopup) return originalOpen.call(window, url, target, features);
      const width = 500;
      const height = 650;
      // `availLeft`/`availTop` (screen origin in the global desktop coordinate space)
      // are supported by all major browsers but missing from TS's Screen type.
      const screenOrigin = window.screen as Screen & { availLeft?: number; availTop?: number };
      const left = Math.round((screenOrigin.availLeft || 0) + window.screenX + (window.outerWidth - width) / 2);
      const top = Math.round((screenOrigin.availTop || 0) + window.screenY + (window.outerHeight - height) / 2);
      // Firebase passes its own left/top/width/height (computed against the
      // primary display, which is why the popup lands on the wrong screen).
      // Per spec the first occurrence of a window feature wins, so strip them
      // to let our values take effect.
      const kept = (features ?? '')
        .split(',')
        .filter((f) => !/^(left|top|screenx|screeny|width|height)\s*=/i.test(f.trim()))
        .join(',');
      const positioned = `${kept ? `${kept},` : ''}width=${width},height=${height},left=${left},top=${top}`;
      return originalOpen.call(window, url, target, positioned);
    };
    // defineProperty rather than plain assignment: `window.open` is non-writable
    // in some environments (e.g. jsdom), where `window.open = ...` silently no-ops.
    Object.defineProperty(window, 'open', { value: patchedOpen, writable: true, configurable: true });
    const restore = () => {
      if (window.open === patchedOpen) {
        Object.defineProperty(window, 'open', { value: originalOpen, writable: true, configurable: true });
      }
    };
    const result = fn(...args);
    if (result instanceof Promise) {
      result.then(restore, restore);
      return result;
    }
    restore();
    return result;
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

  // In emulator mode the auth popup is served from the emulator URL, not the
  // authDomain, so both hosts must be recognized as Firebase popups.
  const popupUrlHosts = [config.authDomain, config.emulatorUrl ? new URL(config.emulatorUrl).host : undefined];

  return {
    app,
    clientAuth,
    isFirebaseEmulator: config.isEmulator,
    googleAuthProvider,
    microsoftAuthProvider,
    signInWithOAuth: withPopupOnCurrentScreen(signInWithPopup, popupUrlHosts),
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
    reauthenticateWithPopup: withPopupOnCurrentScreen(reauthenticateWithPopup, popupUrlHosts),
  };
}
