import { useState, type ReactNode } from 'react';
import { browserKind, dismissInstall, inAppBrowser, installDismissed, isStandalone, platform, useInstall, type BrowserKind } from '../lib/install';
import { Icon } from './Icon';
import { L, Lf } from '../lib/lang';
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
          <span className="block text-sm font-bold text-white">{Lf(`Put ${APP_NAME} on your home screen`, `Įsidėk ${APP_NAME} į pradžios ekraną`, 'Put {0} on your home screen', [APP_NAME])}</span>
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

/** "Tap [📤] **Share**" → text with a bold word and an icon (so each step is one translatable line). */
function rich(text: string, vars: Record<string, string> = {}): ReactNode {
  const filled = text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
  return (
    <>
      {filled.split(/(\*\*[^*]+\*\*|\[[^\]]+\])/).map((part, i) =>
        part.startsWith('**') ? <B key={i}>{part.slice(2, -2)}</B> : part.startsWith('[') ? <I key={i} name={part.slice(1, -1)} /> : part,
      )}
    </>
  );
}

/** Step-by-step "add to home screen" for this phone and browser (menu names as the phone shows them in each language). */
function installSteps(os: 'ios' | 'android' | 'other', browser: BrowserKind, inApp: string | null): ReactNode[] {
  const openFromHome = rich(L('Open Squzo from your home screen', 'Atsidaryk Squzo iš pradžios ekrano'));
  const thenFollow = rich(L('Then follow the steps shown there.', 'Tada sek ten rodomus žingsnius.'));
  if (inApp)
    return os === 'ios'
      ? [rich(L("You're inside {app}. Tap **•••** and choose **Open in Safari**.", 'Esi programėlėje {app}. Bakstelėk **•••** ir pasirink **Atidaryti per Safari**.'), { app: inApp }), thenFollow]
      : [rich(L("You're inside {app}. Tap **⋮** and choose **Open in browser** (Chrome).", 'Esi programėlėje {app}. Bakstelėk **⋮** ir pasirink **Atidaryti naršyklėje** (Chrome).'), { app: inApp }), thenFollow];
  if (os === 'ios') {
    if (browser === 'safari')
      return [
        rich(L('Tap [📤] **Share** (at the bottom, or under **•••** on newer iPhones)', 'Bakstelėk [📤] **Bendrinti** (apačioje arba naujesniuose iPhone po **•••**)')),
        rich(L('Scroll down and choose [➕] **Add to Home Screen**, then **Add**', 'Slink žemyn, pasirink [➕] **Pridėti prie pradžios ekrano**, tada **Pridėti**')),
        openFromHome,
      ];
    if (browser === 'chrome' || browser === 'edge')
      return [rich(L('Tap [📤] **Share** next to the address bar', 'Bakstelėk [📤] **Bendrinti** šalia adreso juostos')), rich(L('Choose [➕] **Add to Home Screen**', 'Pasirink [➕] **Pridėti prie pradžios ekrano**')), openFromHome];
    return [rich(L('Open this page in **Safari**', 'Atidaryk šį puslapį per **Safari**')), rich(L('Tap [📤] **Share** → **Add to Home Screen**', 'Bakstelėk [📤] **Bendrinti** → **Pridėti prie pradžios ekrano**'))];
  }
  if (browser === 'samsung')
    return [
      rich(L('Tap the menu **≡** at the bottom right', 'Bakstelėk meniu **≡** apačioje dešinėje')),
      rich(L('Choose **Add page to** → **Home screen** (or **Install** if you see it)', 'Pasirink **Pridėti puslapį prie** → **Pradžios ekranas** (arba **Įdiegti**, jei matai)')),
      openFromHome,
    ];
  if (browser === 'firefox') return [rich(L('Tap the menu [⋮]', 'Bakstelėk meniu [⋮]')), rich(L('Choose **Install** or **Add to Home screen**', 'Pasirink **Įdiegti** arba **Pridėti prie pradžios ekrano**'))];
  return [
    rich(L('Open the browser menu [⋮] at the top right', 'Atidaryk naršyklės meniu [⋮] viršuje dešinėje')),
    rich(L('Tap **Install app** or **Add to Home screen**', 'Bakstelėk **Įdiegti programą** arba **Pridėti prie pradžios ekrano**')),
    openFromHome,
  ];
}
