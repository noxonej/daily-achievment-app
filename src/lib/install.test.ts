import { describe, expect, it } from 'vitest';
import { browserKind, inAppBrowser, openInChromeUrl } from './install';

const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1';
const SAMSUNG = 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36';
const CHROME_ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36';
const INSTA_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 337.0.3.23.54';
const TIKTOK_ANDROID = 'Mozilla/5.0 (Linux; Android 13; SM-A546B Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 musical_ly_2023';
const WEBVIEW = 'Mozilla/5.0 (Linux; Android 13; SM-A146B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36';

describe('browser detection', () => {
  it('names the browser for the install steps', () => {
    expect(browserKind(SAFARI)).toBe('safari');
    expect(browserKind(CHROME_IOS)).toBe('chrome');
    expect(browserKind(SAMSUNG)).toBe('samsung');
    expect(browserKind(CHROME_ANDROID)).toBe('chrome');
  });
  it('spots in-app browsers where Google sign-in is blocked', () => {
    expect(inAppBrowser(INSTA_IOS)).toBe('Instagram');
    expect(inAppBrowser(TIKTOK_ANDROID)).toBe('TikTok');
    expect(inAppBrowser(WEBVIEW)).toBe('this app');
    expect(inAppBrowser(SAFARI)).toBeNull();
    expect(inAppBrowser(CHROME_IOS)).toBeNull();
    expect(inAppBrowser(SAMSUNG)).toBeNull();
    expect(inAppBrowser(CHROME_ANDROID)).toBeNull();
  });
  it('builds an Android link that opens Chrome', () => {
    expect(openInChromeUrl('https://noxonej.github.io/daily-achievment-app/?invite=abc')).toBe(
      'intent://noxonej.github.io/daily-achievment-app/?invite=abc#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fnoxonej.github.io%2Fdaily-achievment-app%2F%3Finvite%3Dabc;end',
    );
  });
});
