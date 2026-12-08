import { useState, type ReactNode } from 'react';
import { browserKind, dismissInstall, inAppBrowser, installDismissed, isStandalone, platform, useInstall, type BrowserKind } from '../lib/install';
import { Icon } from './Icon';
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
          aria-label="Dismiss"
          className="absolute top-2.5 right-2.5 w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-white/10"
        >
          <Icon name="✕" size={16} />
        </button>
      )}
      <button onClick={() => setOpen((o) => always || !o)} aria-expanded={open} className="w-full flex items-center gap-3 pr-8 text-left">
        <Logo size={always ? 44 : 36} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold text-white">Put {APP_NAME} on your home screen</span>
          {(always || open) && <span className="block text-xs text-slate-400">Opens full-screen like a real app and works without internet.</span>}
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
          Install app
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

/** Step-by-step "add to home screen" for this phone and browser. */
function installSteps(os: 'ios' | 'android' | 'other', browser: BrowserKind, inApp: string | null): ReactNode[] {
  if (inApp) {
    return os === 'ios'
      ? [<>You're inside {inApp}. Tap <B>•••</B> and choose <B>Open in Safari</B>.</>, <>Then follow the steps shown there.</>]
      : [<>You're inside {inApp}. Tap <B>⋮</B> and choose <B>Open in browser</B> (Chrome).</>, <>Then follow the steps shown there.</>];
  }
  if (os === 'ios') {
    if (browser === 'safari')
      return [
        <>Tap <I name="📤" /> <B>Share</B> (at the bottom, or under <B>•••</B> on newer iPhones)</>,
        <>Scroll down and choose <I name="➕" /> <B>Add to Home Screen</B>, then <B>Add</B></>,
        <>Open Squzo from your home screen</>,
      ];
    if (browser === 'chrome' || browser === 'edge')
      return [
        <>Tap <I name="📤" /> <B>Share</B> next to the address bar</>,
        <>Choose <I name="➕" /> <B>Add to Home Screen</B></>,
        <>Open Squzo from your home screen</>,
      ];
    return [<>Open this page in <B>Safari</B></>, <>Tap <I name="📤" /> <B>Share</B> → <B>Add to Home Screen</B></>];
  }
  if (browser === 'samsung')
    return [
      <>Tap the menu <B>≡</B> at the bottom right</>,
      <>Choose <B>Add page to</B> → <B>Home screen</B> (or <B>Install</B> if you see it)</>,
      <>Open Squzo from your home screen</>,
    ];
  if (browser === 'firefox')
    return [<>Tap the menu <I name="⋮" /></>, <>Choose <B>Install</B> or <B>Add to Home screen</B></>];
  return [
    <>Open the browser menu <I name="⋮" /> at the top right</>,
    <>Tap <B>Install app</B> or <B>Add to Home screen</B></>,
    <>Open Squzo from your home screen</>,
  ];
}
