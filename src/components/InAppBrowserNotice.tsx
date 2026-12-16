import { useState } from 'react';
import { openInChromeUrl, platform } from '../lib/install';
import { Icon } from './Icon';
import { L, Lf } from '../lib/lang';

/**
 * Shown above "Continue with Google" when Squzo was opened inside another app (Instagram, TikTok,
 * Snapchat…). Google blocks sign-in in those built-in browsers, so we help people jump to the real
 * one: on Android with one tap (opens Chrome), on iPhone with Copy link + the ••• menu.
 */
export function InAppBrowserNotice({ app }: { app: string }) {
  const os = platform();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      // Clipboard blocked: select the address so it can be copied by hand.
      window.prompt(L('Copy this link and open it in your browser:', 'Nukopijuok šią nuorodą ir atidaryk ją naršyklėje:'), location.href);
    }
  }

  return (
    <div role="alert" className="mb-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3.5 text-left">
      <p className="text-sm font-bold text-white">{Lf(`Open Squzo in ${os === 'ios' ? 'Safari' : 'Chrome'} to sign in`, `Atidaryk Squzo per ${os === 'ios' ? 'Safari' : 'Chrome'}, kad prisijungtum`, 'Open Squzo in {0} to sign in', [os === 'ios' ? 'Safari' : 'Chrome'])}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-300">
        {Lf(`You opened this link inside ${app}. Google doesn't allow sign-in there, and you can't put the app on your home screen from it.`, `Šią nuorodą atidarei programėlėje ${app}. Google neleidžia ten prisijungti, o iš ten negalima pridėti programėlės prie pradžios ekrano.`, 'You opened this link inside {0}. Google doesn\'t allow sign-in there, and you can\'t put the app on your home screen from it.', [app])}
        {os === 'ios' ? (
          <>
            {' '}{L('Tap', 'Bakstelėk')} <b>•••</b> {L('(or the compass) at the corner and choose', '(arba kompasą) kampe ir pasirink')} <b>{L('Open in Safari', 'Atidaryti per Safari')}</b>{L(', or copy the link and paste it in Safari.', ' arba nukopijuok nuorodą ir įklijuok ją į Safari.')}
          </>
        ) : (
          <>
            {' '}{L('Tap the button below, or use', 'Bakstelėk mygtuką žemiau arba naudok')} <b>⋮</b> → <b>{L('Open in browser', 'Atidaryti naršyklėje')}</b>.
          </>
        )}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {os === 'android' && (
          <a href={openInChromeUrl()} className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-2 text-xs font-bold text-[#1f1300]">
            {L('Open in Chrome', 'Atidaryti per Chrome')}
          </a>
        )}
        <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold text-white">
          <Icon name="🔗" size={14} />
          {copied ? L('Link copied', 'Nuoroda nukopijuota') : L('Copy link', 'Kopijuoti nuorodą')}
        </button>
      </div>
    </div>
  );
}
