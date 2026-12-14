import { useState, type ReactNode } from 'react';
import { browserKind, dismissInstall, inAppBrowser, installDismissed, isStandalone, platform, useInstall, type BrowserKind } from '../lib/install';
import { Icon } from './Icon';
import { L, isLt } from '../lib/lang';
import { Logo } from './Logo';
import { APP_NAME } from '../lib/brand';

/** Explains how to put the app on the home screen (where it opens full-screen and works offline). */
export function InstallCard({ always = false }: { always?: boolean }) {
  const { canPrompt, prompt } = useInstall();
  const [hidden, setHidden] = useState(() => !always && installDismissed());
  // On Today it's one tidy row; the how-to only opens when tapped.
  const [open, setOpen] = useState(always);
  if (hidden || isStandalone()) return null;
  const os = platform();
  const browser = browserKind();
  const inApp = inAppBrowser();

  return (
    <div className={`relative rounded-2xl border border-white/10 bg-white/[0.03] ${always ? "p-4" : "px-4 py-3"}`}>
      {!always && (
        <button
          onClick={() => {
            dismissInstall();
            setHidden(true);
          }}
          aria-label={L('Dismiss', 'Uždaryti')}
          className="absolute top-2.5 right-2.5 w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-white/10"
        >
          <Icon name="✕" size={16} />
        </button>
      )}
      <button onClick={() => setOpen((o) => always || !o)} aria-expanded={open} className="w-full flex items-center gap-3 pr-8 text-left">
        <Logo size={always ? 44 : 36} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold text-white">{L(`Put ${APP_NAME} on your home screen`, `Įsidėk ${APP_NAME} į pradžios ekraną`)}</span>
          {(always || open) && <span className="block text-xs text-slate-400">{L('Opens full-screen like a real app and works without internet.', 'Atsidaro per visą ekraną kaip tikra programėlė ir veikia be interneto.')}</span>}
        </span>
        {!always && <Icon name="›" size={18} className={`shrink-0 text-slate-500 transition-transform duration-300 ${open ? 'rotate-90' : ''}`} />}
      </button>
      <div className="reveal-rows" data-open={open}>
      <div>
      {canPrompt ? (
        <button
          onClick={() => void prompt()}
          className="mt-3.5 w-full rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold py-2.5 text-sm"
        >
          {L('Install app', 'Įdiegti programėlę')}
        </button>
      ) : (
        <ol className="mt-3.5 space-y-2 text-sm text-slate-200">
          {installSteps(os, browser, inApp).map((line, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <Step n={i + 1} />
              <span className="min-w-0">{line}</span>
            </li>
          ))}
        </ol>
      )}
      </div>
      </div>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span className="shrink-0 w-5 h-5 rounded-full bg-white/10 text-[11px] font-bold text-white flex items-center justify-center">{n}</span>
  );
}

const B = ({ children }: { children: ReactNode }) => <b className="text-white">{children}</b>;
const I = ({ name }: { name: string }) => <Icon name={name} size={16} className="inline -mt-0.5 text-amber-300" />;

/** Step-by-step "add to home screen" for this phone and browser (menu names as the phone shows them in each language). */
function installSteps(os: 'ios' | 'android' | 'other', browser: BrowserKind, inApp: string | null): ReactNode[] {
  const lt = isLt();
  const openFromHome = lt ? <>Atsidaryk Squzo iš pradžios ekrano</> : <>Open Squzo from your home screen</>;
  const thenFollow = lt ? <>Tada sek ten rodomus žingsnius.</> : <>Then follow the steps shown there.</>;
  if (inApp) {
    if (lt)
      return os === 'ios'
        ? [<>Esi programėlėje {inApp}. Bakstelėk <B>•••</B> ir pasirink <B>Atidaryti per Safari</B>.</>, thenFollow]
        : [<>Esi programėlėje {inApp}. Bakstelėk <B>⋮</B> ir pasirink <B>Atidaryti naršyklėje</B> (Chrome).</>, thenFollow];
    return os === 'ios'
      ? [<>You're inside {inApp}. Tap <B>•••</B> and choose <B>Open in Safari</B>.</>, thenFollow]
      : [<>You're inside {inApp}. Tap <B>⋮</B> and choose <B>Open in browser</B> (Chrome).</>, thenFollow];
  }
  if (os === 'ios') {
    if (browser === 'safari')
      return lt
        ? [
            <>Bakstelėk <I name="📤" /> <B>Bendrinti</B> (apačioje arba naujesniuose iPhone po <B>•••</B>)</>,
            <>Slink žemyn, pasirink <I name="➕" /> <B>Pridėti prie pradžios ekrano</B>, tada <B>Pridėti</B></>,
            openFromHome,
          ]
        : [
            <>Tap <I name="📤" /> <B>Share</B> (at the bottom, or under <B>•••</B> on newer iPhones)</>,
            <>Scroll down and choose <I name="➕" /> <B>Add to Home Screen</B>, then <B>Add</B></>,
            openFromHome,
          ];
    if (browser === 'chrome' || browser === 'edge')
      return lt
        ? [<>Bakstelėk <I name="📤" /> <B>Bendrinti</B> šalia adreso juostos</>, <>Pasirink <I name="➕" /> <B>Pridėti prie pradžios ekrano</B></>, openFromHome]
        : [<>Tap <I name="📤" /> <B>Share</B> next to the address bar</>, <>Choose <I name="➕" /> <B>Add to Home Screen</B></>, openFromHome];
    return lt
      ? [<>Atidaryk šį puslapį per <B>Safari</B></>, <>Bakstelėk <I name="📤" /> <B>Bendrinti</B> → <B>Pridėti prie pradžios ekrano</B></>]
      : [<>Open this page in <B>Safari</B></>, <>Tap <I name="📤" /> <B>Share</B> → <B>Add to Home Screen</B></>];
  }
  if (browser === 'samsung')
    return lt
      ? [<>Bakstelėk meniu <B>≡</B> apačioje dešinėje</>, <>Pasirink <B>Pridėti puslapį prie</B> → <B>Pradžios ekranas</B> (arba <B>Įdiegti</B>, jei matai)</>, openFromHome]
      : [<>Tap the menu <B>≡</B> at the bottom right</>, <>Choose <B>Add page to</B> → <B>Home screen</B> (or <B>Install</B> if you see it)</>, openFromHome];
  if (browser === 'firefox')
    return lt
      ? [<>Bakstelėk meniu <I name="⋮" /></>, <>Pasirink <B>Įdiegti</B> arba <B>Pridėti prie pradžios ekrano</B></>]
      : [<>Tap the menu <I name="⋮" /></>, <>Choose <B>Install</B> or <B>Add to Home screen</B></>];
  return lt
    ? [<>Atidaryk naršyklės meniu <I name="⋮" /> viršuje dešinėje</>, <>Bakstelėk <B>Įdiegti programą</B> arba <B>Pridėti prie pradžios ekrano</B></>, openFromHome]
    : [<>Open the browser menu <I name="⋮" /> at the top right</>, <>Tap <B>Install app</B> or <B>Add to Home screen</B></>, openFromHome];
}
