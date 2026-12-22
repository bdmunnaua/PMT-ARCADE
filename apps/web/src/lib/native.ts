/**
 * The Android app (Capacitor): the same website, inside a native shell that adds phone
 * notifications with sound, native Google sign-in, the back button, pmtarcade.com links opening
 * in the app, and the screen staying on during a game. On the normal website all of this is off.
 *
 * Plugins are imported on demand so the website bundle does not grow.
 */
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { post } from './api';

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

const TOKEN_KEY = 'arena.pushToken';

function rememberToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked: the server forgets stale tokens on its own */
  }
}

function savedToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/**
 * Signed in on the app: ask once for notification permission, register with Firebase Cloud
 * Messaging and give the token to the server. Tapping a notification opens its page.
 * Returns a cleanup function.
 */
export async function startPush(open: (path: string) => void): Promise<() => void> {
  if (!isNativeApp()) return () => undefined;
  const { PushNotifications } = await import('@capacitor/push-notifications');
  const handles = [
    await PushNotifications.addListener('registration', (t) => {
      rememberToken(t.value);
      void post('/api/me/push-tokens', { token: t.value, platform: 'android' }).catch(() => undefined);
    }),
    await PushNotifications.addListener('registrationError', (e) => console.warn('push registration failed', e.error)),
    await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
      const link = (a.notification.data as { link?: string } | undefined)?.link;
      if (link && link.startsWith('/')) open(link);
    }),
  ];
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await PushNotifications.requestPermissions();
  if (perm.receive === 'granted') await PushNotifications.register();
  return () => handles.forEach((h) => void h.remove());
}

/** Before signing out on the app: stop notifications to this phone and forget the Google account choice. */
export async function nativeSignOut(): Promise<void> {
  if (!isNativeApp()) return;
  const token = savedToken();
  if (token) await post('/api/me/push-tokens/remove', { token, platform: 'android' }).catch(() => undefined);
  rememberToken(null);
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  await FirebaseAuthentication.signOut().catch(() => undefined);
}

/**
 * Google sign-in with the phone's own account picker (Google refuses its sign-in page inside
 * apps). Returns the Google ID token, which the website signs in to Firebase with.
 */
export async function nativeGoogleIdToken(): Promise<string | null> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  const r = await FirebaseAuthentication.signInWithGoogle();
  return r.credential?.idToken ?? null;
}

/**
 * Back button and links: back goes to the previous page (on the home page it puts the app in
 * the background); during a game it does nothing, so a game is never left by accident — the
 * table has its own Leave button. pmtarcade.com links (invites) open the right page.
 */
export async function startAppShell(open: (path: string) => void): Promise<() => void> {
  if (!isNativeApp()) return () => undefined;
  const { App } = await import('@capacitor/app');
  const handles = [
    await App.addListener('backButton', ({ canGoBack }) => {
      if (document.body.classList.contains('game-full-open')) return;
      // an open dialog closes first (dialogs listen for Escape)
      const dialog = document.querySelector('[role="dialog"]');
      if (dialog) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return;
      }
      if (canGoBack && window.location.pathname !== '/') window.history.back();
      else void App.minimizeApp();
    }),
    await App.addListener('appUrlOpen', ({ url }) => {
      try {
        const u = new URL(url);
        if (/(^|\.)pmtarcade\.com$/.test(u.hostname)) open(u.pathname + u.search + u.hash);
      } catch {
        /* not a link we know */
      }
    }),
  ];
  return () => handles.forEach((h) => void h.remove());
}

/**
 * Status-bar icons follow the site's theme: light icons on the dark theme, dark icons on the
 * light one (the page itself is drawn under the status bar). Call once at start-up.
 */
export function startSystemBars(): void {
  if (!isNativeApp()) return;
  const root = document.documentElement;
  let last = '';
  const apply = () => {
    const style = root.classList.contains('dark') ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
    if (style === last) return;
    last = style;
    void SystemBars.setStyle({ style }).catch(() => undefined);
  };
  apply();
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['class'] });
}

/** keeps the phone screen on while a game is on the table */
export async function keepScreenOn(on: boolean): Promise<void> {
  if (!isNativeApp()) return;
  const { KeepAwake } = await import('@capacitor-community/keep-awake');
  await (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => undefined);
}
