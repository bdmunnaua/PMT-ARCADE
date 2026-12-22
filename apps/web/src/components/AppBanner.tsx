/** "Get the Android app" banner for Android phones using the website in a browser (not the app). */
import { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { t } from '../lib/i18n';
import { isNativeApp } from '../lib/native';

const HIDE_KEY = 'app-banner-hidden';
const IN_APP_KEY = 'in-android-app';

function inAndroidApp(): boolean {
  if (isNativeApp()) return true;
  try {
    // the app (Trusted Web Activity) opens the site with this referrer; remember it for the visit
    if (document.referrer.startsWith('android-app://')) sessionStorage.setItem(IN_APP_KEY, '1');
    return sessionStorage.getItem(IN_APP_KEY) === '1' || window.matchMedia('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}

function hidden(): boolean {
  try {
    return localStorage.getItem(HIDE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AndroidAppBanner() {
  const [show, setShow] = useState(() => /Android/i.test(navigator.userAgent) && !inAndroidApp() && !hidden());
  if (!show) return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-white shadow">
      <Smartphone className="size-6 shrink-0" />
      <a href="/download/" className="min-w-0 flex-1">
        <p className="text-sm font-bold">{t('Get the Android app')}</p>
        <p className="text-xs text-white/80">{t('Full screen, voice chat and notifications — free download.')}</p>
      </a>
      <a href="/download/" className="rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-emerald-700">
        {t('Download')}
      </a>
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(HIDE_KEY, '1');
          } catch {
            /* the banner simply comes back next time */
          }
          setShow(false);
        }}
        className="grid size-7 place-items-center rounded-full text-white/80 hover:bg-white/15"
        aria-label={t('Close')}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
