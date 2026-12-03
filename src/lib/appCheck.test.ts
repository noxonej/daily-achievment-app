import { afterEach, describe, expect, it, vi } from 'vitest';
import { appCheckConfigured, appCheckHeaders, fsFetch } from './appCheck';

describe('App Check', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('is on with the built-in Squzo site key and web app id', () => {
    expect(appCheckConfigured()).toBe(true);
  });

  it('fsFetch keeps the request as it was when no token can be had (offline, blocked)', async () => {
    const seen: RequestInit[] = [];
    vi.stubGlobal('fetch', async (_u: string, init: RequestInit) => {
      seen.push(init);
      return new Response('{}');
    });
    // No document in Node: reCAPTCHA can't load, so the header is simply left out.
    expect(await appCheckHeaders()).toEqual({});
    await fsFetch('https://firestore.googleapis.com/x', { method: 'PATCH', headers: { 'content-type': 'application/json' } });
    expect(seen[0].method).toBe('PATCH');
    expect(seen[0].headers).toEqual({ 'content-type': 'application/json' });
  });
});

describe('App Check when configured', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
    localStorage.clear();
  });

  async function setup() {
    vi.stubEnv('VITE_APPCHECK_SITE_KEY', 'site-key');
    vi.stubEnv('VITE_FIREBASE_APP_ID', '1:123:web:abc');
    const grecaptcha = { enterprise: { ready: (cb: () => void) => cb(), execute: vi.fn(async () => 'rc-token') } };
    vi.stubGlobal('window', { grecaptcha });
    vi.stubGlobal('document', { createElement: () => ({}), head: { appendChild: (s: { onload: () => void }) => s.onload() } });
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ token: 'ac-token', ttl: '3600s' })));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const mod = await import('./appCheck');
    return { mod, fetchMock, grecaptcha };
  }

  it('sends the token and reuses it across app restarts (one reCAPTCHA check)', async () => {
    const first = await setup();
    expect(await first.mod.appCheckHeaders()).toEqual({ 'X-Firebase-AppCheck': 'ac-token' });
    expect(first.fetchMock).toHaveBeenCalledTimes(1);
    // "Reopen the app": fresh module, same localStorage.
    vi.resetModules();
    const again = await import('./appCheck');
    expect(await again.appCheckHeaders()).toEqual({ 'X-Firebase-AppCheck': 'ac-token' });
    expect(first.fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ignores an expired stored token', async () => {
    localStorage.setItem('squzo-appcheck', JSON.stringify({ token: 'old', expiresAt: Date.now() - 1, appId: '1:123:web:abc' }));
    const { mod, fetchMock } = await setup();
    expect(await mod.appCheckHeaders()).toEqual({ 'X-Firebase-AppCheck': 'ac-token' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stays silent when the exchange fails', async () => {
    const { mod, fetchMock } = await setup();
    fetchMock.mockImplementation(async () => new Response('no', { status: 403 }));
    expect(await mod.appCheckHeaders()).toEqual({});
  });
});
