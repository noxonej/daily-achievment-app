import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

// Captured as early as possible: the browser fires this once, shortly after load.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

export function isStandalone(): boolean {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

export function platform(): 'ios' | 'android' | 'other' {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'other';
}

export type BrowserKind = 'safari' | 'chrome' | 'samsung' | 'firefox' | 'edge' | 'opera' | 'other';

/** Which browser this is, for the right install steps (iPhone: Chrome/Edge/Firefox all run on Safari's engine). */
export function browserKind(ua: string = navigator.userAgent): BrowserKind {
  if (/SamsungBrowser/i.test(ua)) return 'samsung';
  if (/EdgiOS|EdgA|Edg\//i.test(ua)) return 'edge';
  if (/OPR\/|OPT\/|OPiOS/i.test(ua)) return 'opera';
  if (/FxiOS|Firefox\//i.test(ua)) return 'firefox';
  if (/CriOS|Chrome\//i.test(ua)) return 'chrome';
  if (/Safari\//i.test(ua) && /iPhone|iPad|iPod|Macintosh/i.test(ua)) return 'safari';
  return 'other';
}

/**
 * Apps that open links inside themselves (Instagram, TikTok, Snapchat, Facebook, Messenger…).
 * Google blocks sign-in there ("Error 403: disallowed_useragent") and you can't install from them,
 * so we ask people to open Squzo in their real browser first.
 */
export function inAppBrowser(ua: string = navigator.userAgent): string | null {
  const apps: [RegExp, string][] = [
    [/Instagram/i, 'Instagram'],
    [/musical_ly|TikTok|BytedanceWebview|ByteLocale/i, 'TikTok'],
    [/Snapchat/i, 'Snapchat'],
    [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i, 'Facebook'],
    [/Messenger|MESSENGER/, 'Messenger'],
    [/Twitter|TwitterAndroid/i, 'X'],
    [/LinkedInApp/i, 'LinkedIn'],
    [/Pinterest/i, 'Pinterest'],
    [/\bLine\//i, 'LINE'],
    [/Discord/i, 'Discord'],
    [/GSA\//i, 'the Google app'],
  ];
  for (const [re, name] of apps) if (re.test(ua)) return name;
  // Android web views say "; wv)"; iPhone ones have no "Safari/" at the end.
  if (/Android/i.test(ua) && /; wv\)/.test(ua)) return 'this app';
  if (/iPhone|iPad|iPod/i.test(ua) && !/Safari\//i.test(ua) && !isStandaloneSafe()) return 'this app';
  return null;
}

function isStandaloneSafe(): boolean {
  try {
    return typeof window !== 'undefined' && isStandalone();
  } catch {
    return false;
  }
}

/** Android: a link that asks the phone to open this page in Chrome (works from most in-app browsers). */
export function openInChromeUrl(href: string = location.href): string {
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return {
    canPrompt: !!deferred,
    async prompt(): Promise<boolean> {
      if (!deferred) return false;
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      listeners.forEach((l) => l());
      return outcome === 'accepted';
    },
  };
}

const DISMISS_KEY = 'questlog-install-dismissed';
export function installDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}
export function dismissInstall() {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // ignore
  }
}
