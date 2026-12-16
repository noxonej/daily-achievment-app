import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useBackToClose } from '../lib/backstack';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import { settings, useSettingsPage, type SettingsPage } from '../lib/settingsNav';
import { fullPrefs, t, useSystemReduceMotion } from '../lib/prefs';
import { LANGUAGES, SHOWN_LANGUAGES, shownLanguage, type TKey } from '../lib/i18n';
import { locale, hour12 } from '../lib/locale';
import type { Prefs } from '../lib/types';
import { titleForLevel } from '../lib/xp';
import { isStandalone } from '../lib/install';
import { loadLiveRemindersEnabled, notificationsSupported, saveLiveRemindersEnabled } from '../lib/planReminders';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { Toggle } from './AuthGate';
import { AccountSettings } from './AccountSettings';
import { GoogleCard, GoogleG } from './GoogleConnect';
import { googleConfigured } from '../lib/google';
import { ProfileCard } from './ProfileSettings';
import { AboutPage } from './AboutPage';
import { InstallCard } from './InstallCard';
import { ManageView } from '../views/ManageView';
import { backgroundRemindersSupported, pushIsActive, todaysMoments } from '../lib/nudges';
import { MOTIVATION, localLine } from '../lib/motivation';
import { showSystemNotification } from '../lib/notify';
import { someTabsLocked } from '../lib/unlocks';
import { L, isLt, Lf } from '../lib/lang';
import { tr, loadDict } from '../lib/tr';

const TITLES: Record<SettingsPage, TKey> = {
  home: 'settings.title',
  profile: 'settings.profile',
  account: 'settings.account',
  appearance: 'settings.appearance',
  language: 'settings.language',
  notifications: 'settings.notifications',
  sounds: 'settings.sounds',
  quests: 'settings.quests',
  data: 'settings.data',
  install: 'settings.install',
  about: 'settings.about',
  help: 'settings.help',
};

/** Full-screen Settings, laid out like a phone's settings app: grouped rows that open sub-pages. */
export function SettingsScreen() {
  const page = useSettingsPage();
  const prevRef = useRef<SettingsPage | null>(null);
  const dir = prevRef.current === null ? 'up' : page === 'home' ? 'left' : 'right';
  useEffect(() => {
    prevRef.current = page;
  }, [page]);

  useEffect(() => {
    if (!page) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [page]);

  // Phone Back button / Escape: from a sub-page go back to the list, from the list close Settings.
  useBackToClose(!!page, () => (page === 'home' ? settings.close() : settings.open('home')));

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [page]);

  if (!page) return null;

  return (
    <div
      ref={scrollRef}
      data-overlay
      role="dialog"
      aria-modal="true"
      aria-label={t(TITLES[page])}
      className={`fixed inset-0 z-[70] bg-canvas bg-grid overflow-y-auto overscroll-contain ${dir === 'up' ? 'sheet-in' : ''}`}
    >
      <div className="sticky top-0 z-10 bg-canvas/[0.97] border-b border-white/10 pt-[env(safe-area-inset-top)]">
        <div className="max-w-2xl mx-auto px-2 h-14 flex items-center gap-1">
          <button
            onClick={() => (page === 'home' ? settings.close() : settings.open('home'))}
            aria-label={page === 'home' ? t('common.done') : t('common.back')}
            className="h-10 min-w-10 px-2 flex items-center gap-1 rounded-full text-amber-300 font-semibold hover:bg-white/10"
          >
            {page === 'home' ? <Icon name="✕" size={20} /> : <Icon name="⬅" size={20} />}
            <span className="text-sm hidden min-[380px]:inline">{page === 'home' ? '' : t('settings.title')}</span>
          </button>
          <h1 className="flex-1 text-center font-display text-[17px] font-bold text-white truncate pr-12 min-[380px]:pr-24">
            {t(TITLES[page])}
          </h1>
        </div>
      </div>
      <div
        key={page}
        className={`max-w-2xl mx-auto px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] ${
          dir === 'right' ? 'animate-view-right' : dir === 'left' ? 'animate-view-left' : ''
        }`}
      >
        {page === 'home' && <Home />}
        {page === 'profile' && <ProfileCard />}
        {page === 'account' && (
          <>
            <GoogleCard />
            <AccountSettings />
          </>
        )}
        {page === 'appearance' && <AppearancePage />}
        {page === 'language' && <LanguagePage />}
        {page === 'notifications' && <NotificationsPage />}
        {page === 'sounds' && <SoundsPage />}
        {page === 'quests' && <ManageView part="quests" />}
        {page === 'data' && <ManageView part="data" />}
        {page === 'install' && <InstallCard always />}
        {page === 'about' && <AboutPage />}
        {page === 'help' && <HelpPage />}
      </div>
    </div>
  );
}

function usePrefs(): [Prefs, (p: Partial<Prefs>) => void] {
  const { state, dispatch } = useApp();
  return [fullPrefs(state.prefs), (p) => dispatch({ type: 'SET_PREFS', prefs: p })];
}

function Home() {
  const { state, stats, dispatch } = useApp();
  const auth = useAuth();
  const [prefs, setPrefs] = usePrefs();
  const lang = LANGUAGES.find((l) => l.code === shownLanguage(prefs.language));
  const themeLabel = t(prefs.theme === 'light' ? 'appearance.light' : prefs.theme === 'system' ? 'appearance.system' : 'appearance.dark');

  return (
    <div className="space-y-6 stagger">
      <button
        onClick={() => settings.open('profile')}
        className="w-full flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-left hover:border-white/20"
      >
        <Avatar look={state.character} size={56} />
        <span className="flex-1 min-w-0">
          <span className="block font-display text-lg font-bold text-white truncate">{state.profile?.name || auth?.account.name || t('settings.profile')}</span>
          <span className="block text-xs text-slate-400">
            LV {stats.level} · {titleForLevel(stats.level)}
          </span>
        </span>
        <Icon name="›" size={20} className="text-slate-500" />
      </button>

      {auth && !auth.account.google && googleConfigured() && (
        <button
          onClick={() => settings.open('account')}
          className="w-full flex items-center gap-3 rounded-2xl border border-sky-400/30 bg-sky-500/[0.07] p-3.5 text-left hover:border-sky-400/60"
        >
          <span className="shrink-0 w-10 h-10 rounded-full bg-[#fff] flex items-center justify-center">
            <GoogleG size={20} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold text-white">{L('Save your progress', 'Išsaugok savo progresą')}</span>
            <span className="block text-xs text-slate-400">{L('Connect Google to keep it safe and use it on any phone.', 'Prisijunk su Google, kad jis būtų saugus ir pasiekiamas bet kuriame telefone.')}</span>
          </span>
          <Icon name="›" size={18} className="text-slate-500" />
        </button>
      )}

      <Group>
        <SwitchRow label={t('settings.simple')} hint={t('settings.simpleHint')} on={prefs.simple} onChange={(v) => setPrefs({ simple: v })} />
        {someTabsLocked(state) && (
          <button onClick={() => dispatch({ type: 'GUIDE_MARK', key: 'tabs:all' })} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-white/[0.04]">
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-white">{t('simple.showAll')}</span>
              <span className="block text-xs text-slate-400 mt-0.5">{t('simple.showAllHint')}</span>
            </span>
            <Icon name="›" size={18} className="text-slate-500" />
          </button>
        )}
        <Row icon="💡" tint="bg-yellow-500" label={t('settings.help')} to="help" />
      </Group>

      <Group title={L('Daily boost', 'Dienos įkvėpimas')}>
        <div className="px-4 py-3.5">
          <p className="text-[15px] font-semibold text-white">{L('On the Today screen, show', 'Šiandien ekrane rodyti')}</p>
          <p className="text-xs text-slate-400 mt-0.5">{L('A new one every day, from over 1,000 quotes with a few famous Bible verses mixed in. Tap Skip for another one.', 'Kasdien naujas, iš daugiau nei 1 000 citatų su keliomis žinomomis Biblijos eilutėmis. Bakstelėk Praleisti, kad gautum kitą.')}</p>
          <div className="mt-3 grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={L('Daily boost', 'Dienos įkvėpimas')}>
            {(
              [
                ['quotes', 'Quotes'],
                ['off', 'Nothing'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="radio"
                aria-checked={id === 'off' ? prefs.daily === 'off' : prefs.daily !== 'off'}
                onClick={() => setPrefs({ daily: id })}
                className={`rounded-lg py-2 text-xs font-semibold border ${
                  (id === 'off' ? prefs.daily === 'off' : prefs.daily !== 'off') ? 'bg-amber-500/20 border-amber-400 text-amber-100' : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </Group>

      <Group title={t('settings.general')}>
        <Row icon="🌗" tint="bg-violet-500" label={t('settings.appearance')} value={themeLabel} to="appearance" />
        <Row icon="🔤" tint="bg-sky-500" label={t('settings.language')} value={lang?.native} to="language" />
        <Row icon="🔔" tint="bg-rose-500" label={t('settings.notifications')} to="notifications" />
        <Row icon="🔊" tint="bg-orange-500" label={t('settings.sounds')} to="sounds" />
      </Group>

      <Group>
        <Row icon="🎯" tint="bg-amber-500" label={t('settings.quests')} value={String(state.quests.filter((q) => !q.archived && !q.wildcardDate && !q.wildcardWeekKey).length)} to="quests" />
        {auth && <Row icon="🔐" tint="bg-emerald-500" label={t('settings.account')} value={auth.account.google?.email ?? (auth.account.pinHash ? 'PIN' : undefined)} to="account" />}
        <Row icon="💾" tint="bg-cyan-500" label={t('settings.data')} to="data" />
      </Group>

      <Group>
        {!isStandalone() && <Row icon="📱" tint="bg-fuchsia-500" label={t('settings.install')} to="install" />}
        <Row icon="ℹ" tint="bg-slate-500" label={t('settings.about')} value="Terms & privacy" to="about" />
      </Group>
    </div>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section>
      {title && <p className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{title}</p>}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] divide-y divide-white/[0.06] overflow-hidden">{children}</div>
    </section>
  );
}

function Row({ icon, tint, label, value, to }: { icon: string; tint: string; label: string; value?: string; to: SettingsPage }) {
  return (
    <button onClick={() => settings.open(to)} className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-white/[0.04]">
      <span className={`w-8 h-8 shrink-0 rounded-[10px] ${tint} text-white flex items-center justify-center`}>
        <Icon name={icon} size={17} />
      </span>
      <span className="flex-1 min-w-0 text-[15px] font-semibold text-white truncate">{label}</span>
      {value && <span className="text-sm text-slate-400 truncate max-w-[40%]">{value}</span>}
      <Icon name="›" size={18} className="shrink-0 text-slate-500" />
    </button>
  );
}

function SwitchRow({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold text-white">{label}</span>
        {hint && <span className="block text-xs text-slate-400 mt-0.5">{hint}</span>}
      </span>
      <Toggle on={on} onChange={onChange} label={label} />
    </div>
  );
}

const THEME_CARDS: Array<{ id: Prefs['theme']; key: TKey; bg: string; card: string; line: string }> = [
  { id: 'dark', key: 'appearance.dark', bg: '#0b0d11', card: '#1b1e23', line: '#3a3f47' },
  { id: 'light', key: 'appearance.light', bg: '#f4f6f8', card: '#ffffff', line: '#cfd5de' },
  { id: 'system', key: 'appearance.system', bg: 'linear-gradient(135deg, #f4f6f8 50%, #0b0d11 50%)', card: '', line: '' },
];

function AppearancePage() {
  const [prefs, setPrefs] = usePrefs();
  const systemReduce = useSystemReduceMotion();
  return (
    <div className="space-y-6">
      <section>
        <p className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t('appearance.theme')}</p>
        <ThemePicker />
      </section>

      <section>
        <p className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{L('Easy reading', 'Lengvas skaitymas')}</p>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={L('Easy reading', 'Lengvas skaitymas')}>
            {(
              [
                ['normal', 'Normal', 'Aa'],
                ['roomy', 'Roomy', 'Aa'],
                ['extra', 'Extra', 'Aa'],
              ] as const
            ).map(([id, label, aa], i) => {
              const on = (prefs.reading ?? 'normal') === id;
              return (
                <button
                  key={id}
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPrefs({ reading: id })}
                  className={`rounded-xl border-2 py-2.5 transition ${on ? 'border-amber-400 bg-amber-500/10' : 'border-white/10 hover:border-white/25'}`}
                >
                  <span className="block font-display font-bold text-white" style={{ fontSize: 16 + i * 4 }}>{aa}</span>
                  <span className="block text-xs font-semibold text-slate-300 mt-0.5">{label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-400 mt-3 leading-relaxed">
            {L('Bigger gaps, bigger text and more space between lines. Good if busy screens are hard to read, or for dyslexia.', 'Didesni tarpai, didesnis tekstas ir daugiau vietos tarp eilučių. Naudinga, jei perkrautus ekranus sunku skaityti, arba esant disleksijai.')}
          </p>
        </div>
      </section>

      <Group>
        <SwitchRow
          label={t('prefs.reduceMotion')}
          hint={systemReduce ? t('prefs.reduceMotionSystem') : undefined}
          on={prefs.reduceMotion || systemReduce}
          onChange={(v) => setPrefs({ reduceMotion: v })}
        />
        <SwitchRow label={t('prefs.splash')} on={prefs.splash} onChange={(v) => setPrefs({ splash: v })} />
      </Group>

      {/* Walk pad side in the World room (2026-11-27). */}
      <section>
        <p className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{L('Walk pad side', 'Ėjimo pulto pusė')}</p>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-xs text-slate-400">{L('Where the walk pad and Jump button sit in your room.', 'Kurioje kambario pusėje yra ėjimo pultas ir šuolio mygtukas.')}</p>
        <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label={L('Walk pad side', 'Ėjimo pulto pusė')}>
          {(['left', 'right'] as const).map((side) => {
            const on = (prefs.walkPad ?? 'right') === side;
            return (
              <button
                key={side}
                role="radio"
                aria-checked={on}
                onClick={() => setPrefs({ walkPad: side })}
                className={`relative h-16 rounded-xl border-2 transition ${on ? 'border-amber-400 bg-amber-500/10' : 'border-white/10 hover:border-white/25'}`}
              >
                <span className={`absolute bottom-2 w-6 h-6 rounded-full bg-white/25 ring-2 ring-white/40 ${side === 'left' ? 'left-2' : 'right-2'}`} aria-hidden="true" />
                <span className="text-sm font-semibold text-white">{side === 'left' ? L('Left', 'Kairėje') : L('Right', 'Dešinėje')}</span>
              </button>
            );
          })}
        </div>
        </div>
      </section>
    </div>
  );
}

function LanguagePage() {
  const [prefs, setPrefs] = usePrefs();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? SHOWN_LANGUAGES.filter((l) => l.name.toLowerCase().includes(s) || l.native.toLowerCase().includes(s) || l.code === s) : SHOWN_LANGUAGES;
  }, [q]);
  const now = new Date();
  const preview = `${now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })} · ${now.toLocaleTimeString(locale(), {
    hour: 'numeric',
    minute: '2-digit',
    hour12: hour12(),
  })}`;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5">
        <p className="text-xs font-semibold text-slate-400">{t('nav.today')}</p>
        <p className="text-[15px] font-bold text-white mt-0.5 first-letter:uppercase">{preview}</p>
      </div>

      <section>
        <p className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t('prefs.timeFormat')}</p>
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white/[0.04] border border-white/10 p-1" role="radiogroup" aria-label={t('prefs.timeFormat')}>
          {(['auto', '12', '24'] as const).map((f) => (
            <button
              key={f}
              role="radio"
              aria-checked={prefs.timeFormat === f}
              onClick={() => setPrefs({ timeFormat: f })}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${prefs.timeFormat === f ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              {t(f === 'auto' ? 'prefs.auto' : f === '12' ? 'prefs.h12' : 'prefs.h24')}
            </button>
          ))}
        </div>
      </section>

      <section>
        <p className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          {t('settings.language')} · {SHOWN_LANGUAGES.length}
        </p>
        {SHOWN_LANGUAGES.length > 6 && (
          <label className="relative block mb-3">
            <Icon name="🔍" size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('lang.search')}
              type="search"
              className="w-full rounded-xl bg-white/5 border border-white/10 pl-10 pr-3 h-11 text-[15px] text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />
          </label>
        )}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] divide-y divide-white/[0.06] overflow-hidden" role="radiogroup" aria-label={t('settings.language')}>
          {list.map((l) => {
            const on = shownLanguage(prefs.language) === l.code;
            return (
              <button
                key={l.code}
                role="radio"
                aria-checked={on}
                lang={l.code}
                onClick={() => void loadDict(l.code).then(() => setPrefs({ language: l.code }), () => setPrefs({ language: l.code }))}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.04]"
              >
                <span className="flex-1 min-w-0">
                  <span className={`block text-[15px] font-semibold ${on ? 'text-amber-300' : 'text-white'}`}>{l.native}</span>
                  {l.native !== l.name && <span className="block text-xs text-slate-500">{l.name}</span>}
                </span>
                {on && <Icon name="✓" size={18} strokeWidth={3} className="text-amber-400 animate-check" />}
              </button>
            );
          })}
          {list.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-500">—</p>}
        </div>
      </section>
    </div>
  );
}

function NotificationsPage() {
  const { state } = useApp();
  const [prefs, setPrefs] = usePrefs();
  const [live, setLive] = useState(loadLiveRemindersEnabled);
  const [permission, setPermission] = useState(() => (notificationsSupported() ? Notification.permission : 'unsupported'));
  const [background, setBackground] = useState<boolean | null>(null);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    void backgroundRemindersSupported().then(setBackground);
  }, []);

  async function ask() {
    if (notificationsSupported() && Notification.permission === 'default') {
      try {
        const p = await Notification.requestPermission();
        setPermission(p);
        return p;
      } catch {
        // the in-app banner still works
      }
    }
    return notificationsSupported() ? Notification.permission : 'unsupported';
  }

  async function toggle(next: boolean) {
    if (next) await ask();
    setLive(next);
    saveLiveRemindersEnabled(next);
  }

  async function toggleNudges(next: boolean) {
    if (next) await ask();
    setPrefs({ nudges: next });
  }

  async function test() {
    const p = await ask();
    if (p !== 'granted') return;
    const n = localLine(MOTIVATION[Math.floor(Math.random() * MOTIVATION.length)]);
    showSystemNotification(n.title, n.body, 'nudge-test');
    setSent(true);
    setTimeout(() => setSent(false), 2000);
  }

  return (
    <div className="space-y-4">
      <Group title={L('Motivation', 'Motyvacija')}>
        <SwitchRow
          label={L('Daily motivation', 'Dienos motyvacija')}
          hint={Lf(`Up to 3 short messages a day, spread naturally between the times below, so you remember your goals. ${MOTIVATION.length} different messages, so they don't repeat for about two weeks. If you have a streak and nothing is done yet, the last one reminds you to save it.`, `Iki 3 trumpų žinučių per dieną, natūraliai išdėstytų tarp nurodytų laikų, kad prisimintum savo tikslus. ${MOTIVATION.length} skirtingos žinutės, todėl jos nesikartoja maždaug dvi savaites. Jei turi seriją ir dar nieko neatlikai, paskutinė primins ją išsaugoti.`, 'Up to 3 short messages a day, spread naturally between the times below, so you remember your goals. {0} different messages, so they don\'t repeat for about two weeks. If you have a streak and nothing is done yet, the last one reminds you to save it.', [MOTIVATION.length])}
          on={prefs.nudges}
          onChange={toggleNudges}
        />
        {prefs.nudges && (
          <>
            <div className="flex items-center gap-3 px-4 py-3.5">
              <span className="flex-1 text-[15px] font-semibold text-white">{L('How many a day', 'Kiek per dieną')}</span>
              <div className="flex rounded-full bg-white/[0.06] p-0.5" role="radiogroup" aria-label={L('Messages a day', 'Žinučių per dieną')}>
                {[1, 2, 3, 4].map((n) => {
                  const on = (prefs.nudgesPerDay ?? 4) === n;
                  return (
                    <button
                      key={n}
                      role="radio"
                      aria-checked={on}
                      onClick={() => setPrefs({ nudgesPerDay: n })}
                      className={`w-10 h-8 rounded-full text-sm font-bold tabular-nums transition-colors ${on ? 'bg-amber-500 text-[#fff]' : 'text-slate-300'}`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="flex items-center gap-3 px-4 py-3.5">
              <span className="flex-1">
                <span className="block text-[15px] font-semibold text-white">{L('Not before', 'Ne anksčiau nei')}</span>
                <span className="block text-xs text-slate-500">{L('and never earlier than 30 minutes after you wake up', 'ir niekada ne anksčiau nei 30 minučių po pabudimo')}</span>
              </span>
              <input
                type="time"
                value={prefs.nudgeFrom ?? '09:00'}
                onChange={(e) => e.target.value && setPrefs({ nudgeFrom: e.target.value })}
                className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-white text-base"
              />
            </label>
            <label className="flex items-center gap-3 px-4 py-3.5">
              <span className="flex-1 text-[15px] font-semibold text-white">{L('Not after', 'Ne vėliau nei')}</span>
              <input
                type="time"
                value={prefs.nudgeTo ?? '21:00'}
                onChange={(e) => e.target.value && setPrefs({ nudgeTo: e.target.value })}
                className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-white text-base"
              />
            </label>
            <div className="px-4 py-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 mr-auto">
                {L('Today:', 'Šiandien:')} {todaysMoments(state).map((at) => new Date(at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })).join(' · ')}
              </span>
              <button onClick={test} className="rounded-full bg-white/[0.06] border border-white/10 hover:bg-white/10 px-3.5 py-2 text-sm font-semibold text-white">
                <Icon name={sent ? '✓' : '🛎'} size={15} className="icon-inline" />
                {sent ? 'Sent' : L('Send me one now', 'Atsiųsk vieną dabar')}
              </button>
            </div>
          </>
        )}
      </Group>
      {prefs.nudges && permission === 'denied' && (
        <p className="px-1 text-xs text-amber-300">{L('Notifications are blocked for Squzo in your phone\'s settings. Allow them there to get your messages.', 'Telefono nustatymuose Squzo pranešimai užblokuoti. Leisk juos ten, kad gautum žinutes.')}</p>
      )}
      {prefs.nudges && permission === 'default' && (
        <button onClick={() => void ask()} className="w-full rounded-2xl bg-amber-500 text-[#fff] font-bold py-3">
          {L('Allow notifications', 'Leisti pranešimus')}
        </button>
      )}
      {prefs.nudges && permission !== 'denied' && (
        <p className="px-1 text-xs text-slate-400">
          {pushIsActive()
            ? L('Delivered by Squzo’s server, so they arrive even when the app is closed.', 'Siunčia Squzo serveris, todėl jos ateina net uždarius programėlę.')
            : /iphone|ipad|ipod/i.test(navigator.userAgent) && !isStandalone()
              ? L('On iPhone, add Squzo to your home screen (Share → Add to Home Screen) and open it from there, so messages can arrive when it’s closed.', 'iPhone telefone pridėk Squzo prie pradžios ekrano (Bendrinti → Pridėti prie pradžios ekrano) ir atidaryk iš ten, kad žinutės ateitų ir uždarius programėlę.')
              : background && isStandalone()
                ? L('Your phone can show them with the app closed. Android picks the exact moment, so one may come a little late.', 'Telefonas gali jas rodyti uždarius programėlę. Tikslų momentą parenka Android, tad kartais žinutė ateina šiek tiek vėliau.')
                : L('Right now they arrive while Squzo is open or in the background. Once Squzo’s push server is switched on, they also arrive when it’s closed.', 'Kol kas jos ateina, kai Squzo atidaryta arba veikia fone. Įjungus Squzo pranešimų serverį, jos ateis ir uždarius programėlę.')}
        </p>
      )}

      <Group title={L('Week plan', 'Savaitės planas')}>
        <SwitchRow
          label={L('Plan reminders', 'Plano priminimai')}
          hint={L('A pop-up and a buzz when something in your week plan starts, while the app is open.', 'Iššokantis langas ir vibracija, kai prasideda kas nors iš savaitės plano, kol programėlė atidaryta.')}
          on={live}
          onChange={toggle}
        />
      </Group>
      {live && permission === 'denied' && (
        <p className="px-1 text-xs text-amber-300">{L('Notifications are blocked in your phone\'s settings, so you\'ll only see the in-app pop-up.', 'Telefono nustatymuose pranešimai užblokuoti, todėl matysi tik iššokantį langą programėlėje.')}</p>
      )}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex gap-3">
        <Icon name="📅" size={20} className="shrink-0 text-amber-300 mt-0.5" />
        <p className="text-sm text-slate-300">
          <b className="text-white">{L('Want alarms even when the app is closed?', 'Nori priminimų net uždarius programėlę?')}</b> {L('Open the Plan tab, tap the bell, and add your plan to your phone\'s calendar. Your phone then reminds you at every time you set.', 'Atidaryk Plano skiltį, bakstelėk varpelį ir pridėk planą į telefono kalendorių. Tada telefonas primins kiekvienu nustatytu laiku.')}
        </p>
      </div>
    </div>
  );
}

function SoundsPage() {
  const [prefs, setPrefs] = usePrefs();
  return (
    <Group>
      <SwitchRow label={t('prefs.sounds')} hint={L('A pling when you tick a quest, and a chime when a focus session ends.', 'Skambtelėjimas pažymėjus užduotį ir varpelis pasibaigus susikaupimo sesijai.')} on={prefs.sounds} onChange={(v) => setPrefs({ sounds: v })} />
      <SwitchRow
        label={t('prefs.haptics')}
        hint={L('Little buzzes when you finish quests and open boxes (Android).', 'Trumpos vibracijos atlikus užduotis ir atidarius dėžes (Android).')}
        on={prefs.haptics}
        onChange={(v) => setPrefs({ haptics: v })}
      />
    </Group>
  );
}

const HELP: Array<{ icon: string; title: string; text: string }> = [
  { icon: '🎯', title: 'Quests', text: 'Small things to do every day (daily quests) or during the week (weekly quests). Tap one when you have done it. Daily quests start fresh every midnight, weekly ones every Monday.' },
  { icon: '⚡', title: 'XP and levels', text: 'Every quest gives XP (points). Harder quests give more. Collect enough XP and you reach the next level.' },
  { icon: '🔥', title: 'Streak', text: 'How many days in a row you finished at least one quest. Do one quest every day to keep the fire going. Finish all of them for a perfect day, which also wins you a chest.' },
  { icon: '🌙', title: 'Rest day', text: 'Life happens. Miss one day in a week and your streak carries on: that day becomes a rest day. Miss two days in a row and it starts again, unless a Streak Shield saves it.' },
  { icon: 'df:chest', title: 'Chests', text: 'You win a chest for every perfect day, every perfect week and every new level. Open them in the wardrobe (tap your character) to win clothes, faces and more.' },
  { icon: 'df:chest', title: 'Rewards', text: 'Quests → Rewards is your own shop. Add real treats (like 30 minutes of gaming) with a price in coins, then buy them when you have earned enough. Treats feel better when they are earned.' },
  { icon: '🧮', title: 'Monthly budget', text: 'In Money, give every euro a job: split what you get this month (after bills and saving) into envelopes like Food and Fun, and see what is left in each as you spend.' },
  { icon: 'coin', title: 'Coins', text: 'The app\'s money. You earn coins from quests, chests and the daily box, and spend them in the wardrobe, your World and your own rewards shop.' },
  { icon: '📦', title: 'Daily box', text: 'Finish one quest and the daily box on Today unlocks. Open it once a day for a prize. Very rarely it has a Mythic item you can\'t get anywhere else.' },
  { icon: '🌙', title: 'Sleep', text: 'Tap Sleep on Today. Plan: your ideal sleep for your age (change it with − and +) and a calculator that tells you when to go to bed for your wake-up time, in 90-minute sleep cycles. Sounds: rain, waves, fan or noise with a timer. Log: tap “Going to sleep”, then “I’m awake” in the morning to see your week. Tips: habits that really help.' },
  { icon: '🐷', title: 'Money modes & saving', text: 'Money → Save: pick what your money focuses on (Balanced, Save hard, Big goal, Safety net, Pay off debt, Grow it, Enjoy now). It sets how much you save first. Below are proven ways to save, with buttons that set them up, and scam warning signs.' },
  { icon: '🎁', title: 'Daily rewards', text: 'Open the app every day and tap Claim on Today. Seven rewards in a row: coins, a Quest Swap, a Streak Shield and a prize chest on day 7. Missed a day? You keep your progress. All 7 days in a row adds 50 bonus coins.' },
  { icon: '🔤', title: 'Easy reading', text: 'Settings → Appearance → Easy reading makes gaps, text and line spacing bigger, and shows full names instead of cutting them off. Good if busy screens are hard to read.' },
  { icon: '🔁', title: 'Quest Swap', text: 'Trade one of today\'s quests for a different one. Back to normal tomorrow.' },
  { icon: '🛡', title: 'Streak Shield', text: 'Saves your streak automatically if you miss a day.' },
  { icon: '⏭', title: 'Skip Pass', text: 'A rare prize. Skip one quest on a busy or sick day: it counts as done (also for your streak) but gives no XP.' },
  { icon: '📅', title: 'Week Plan', text: 'Your routine from Monday to Sunday, like 7:00 Wake up. It repeats every week. Choose "Only once" for one-time things like a dentist visit; they disappear after the day.' },
  { icon: '💰', title: 'Money', text: 'Type in how much you have. Each time you buy something, tap "I spent money". The daily limit shows how much you can still spend today. Add goals (like a car) to save for.' },
  { icon: '📕', title: 'Diary', text: 'In the You tab. A private page for every day, plus notes. Nobody else can see it.' },
  { icon: '🔐', title: 'Your data', text: 'Saved on your phone. Continue with Google for an encrypted backup. Settings → About → Your privacy lists everything that leaves your phone.' },
];

/** The same help in Lithuanian, in the same order (2026-12-14 audit). */
const HELP_LT: Array<{ icon: string; title: string; text: string }> = [
  { icon: '🎯', title: 'Užduotys', text: 'Maži darbai kiekvienai dienai (dienos užduotys) arba savaitei (savaitės užduotys). Bakstelėk, kai padarysi. Dienos užduotys prasideda iš naujo kas vidurnaktį, savaitės kas pirmadienį.' },
  { icon: '⚡', title: 'XP ir lygiai', text: 'Kiekviena užduotis duoda XP (taškų). Sunkesnės duoda daugiau. Surink pakankamai XP ir pasieksi kitą lygį.' },
  { icon: '🔥', title: 'Serija', text: 'Kiek dienų iš eilės atlikai bent vieną užduotį. Kasdien atlik bent vieną, kad ugnis degtų. Atlik visas ir turėsi tobulą dieną, už kurią dar gausi skrynią.' },
  { icon: '🌙', title: 'Poilsio diena', text: 'Visko būna. Praleisk vieną dieną per savaitę ir serija tęsiasi: ta diena tampa poilsio diena. Praleisk dvi dienas iš eilės ir serija prasidės iš naujo, nebent ją išgelbės serijos skydas.' },
  { icon: 'df:chest', title: 'Skrynios', text: 'Skrynią laimi už kiekvieną tobulą dieną, tobulą savaitę ir naują lygį. Atidaryk jas spintoje (bakstelėk savo personažą) ir laimėk drabužių, veidų ir kitko.' },
  { icon: 'df:chest', title: 'Prizai', text: 'Užduotys → Prizai yra tavo parduotuvė. Pridėk tikrų malonumų (pvz. 30 minučių žaidimų) su kaina monetomis ir nusipirk, kai užsidirbsi. Užsidirbti malonumai džiugina labiau.' },
  { icon: '🧮', title: 'Mėnesio biudžetas', text: 'Skiltyje Pinigai kiekvienam eurui duok darbą: šio mėnesio pinigus (po sąskaitų ir taupymo) padalink į vokus, pvz. Maistas ir Pramogos, ir matyk, kiek kiekviename liko.' },
  { icon: 'coin', title: 'Monetos', text: 'Programėlės pinigai. Monetų gauni už užduotis, skrynias ir dienos dėžę, o išleidi spintoje, savo Pasaulyje ir savo prizų parduotuvėje.' },
  { icon: '📦', title: 'Dienos dėžė', text: 'Atlik vieną užduotį ir Šiandien skiltyje atsirakins dienos dėžė. Atidaryk ją kartą per dieną ir gauk prizą. Labai retai joje būna mitinis daiktas, kurio niekur kitur negausi.' },
  { icon: '🌙', title: 'Miegas', text: 'Šiandien skiltyje bakstelėk Miegas. Planas: tavo amžiui tinkamas miego kiekis (keisk − ir +) ir skaičiuoklė, kada eiti miegoti pagal kėlimosi laiką, 90 minučių miego ciklais. Garsai: lietus, bangos, ventiliatorius ar triukšmas su laikmačiu. Žurnalas: bakstelėk „Einu miegoti“, o ryte „Pabudau“ ir matyk savo savaitę. Patarimai: įpročiai, kurie tikrai padeda.' },
  { icon: '🐷', title: 'Pinigų režimai ir taupymas', text: 'Pinigai → Taupyti: pasirink, kam skiri dėmesį (Subalansuota, Taupyti stipriai, Didelis tikslas, Saugumo pagalvė, Grąžinti skolas, Auginti, Mėgautis dabar). Tai nustato, kiek pirmiausia atidedi. Žemiau rasi patikrintų taupymo būdų su mygtukais jiems nustatyti ir sukčiavimo požymius.' },
  { icon: '🎁', title: 'Dienos prizai', text: 'Kasdien atsidaryk programėlę ir Šiandien skiltyje bakstelėk „Atsiimti“. Septyni prizai iš eilės: monetos, užduoties keitimas, serijos skydas ir prizų skrynia 7-ą dieną. Praleidai dieną? Progresas išlieka. Visos 7 dienos iš eilės prideda 50 papildomų monetų.' },
  { icon: '🔤', title: 'Lengvas skaitymas', text: 'Nustatymai → Išvaizda → Lengvas skaitymas padidina tarpus, tekstą ir eilučių aukštį ir rodo pilnus pavadinimus jų nenukirpdamas. Naudinga, jei perkrautus ekranus sunku skaityti.' },
  { icon: '🔁', title: 'Užduoties keitimas', text: 'Iškeisk vieną šiandienos užduotį į kitą. Rytoj viskas grįš į įprastą.' },
  { icon: '🛡', title: 'Serijos skydas', text: 'Automatiškai išsaugo seriją, jei praleidi dieną.' },
  { icon: '⏭', title: 'Praleidimo bilietas', text: 'Retas prizas. Praleisk vieną užduotį užimtą ar ligos dieną: ji įskaitoma kaip atlikta (ir serijai), bet XP neduoda.' },
  { icon: '📅', title: 'Savaitės planas', text: 'Tavo dienotvarkė nuo pirmadienio iki sekmadienio, pvz. 7:00 Keltis. Ji kartojasi kas savaitę. Vienkartiniams dalykams, pvz. vizitui pas odontologą, pasirink „Tik kartą“: jie dingsta po tos dienos.' },
  { icon: '💰', title: 'Pinigai', text: 'Įvesk, kiek turi. Kai ką nors perki, bakstelėk „Išleidau pinigų“. Dienos limitas parodo, kiek šiandien dar gali išleisti. Pridėk tikslų (pvz. automobilį), kuriems taupai.' },
  { icon: '📕', title: 'Dienoraštis', text: 'Skiltyje Tu. Privatus puslapis kiekvienai dienai ir užrašai. Niekas kitas jų nemato.' },
  { icon: '🔐', title: 'Tavo duomenys', text: 'Saugomi tavo telefone. Prisijunk su Google ir turėsi užšifruotą atsarginę kopiją. Nustatymai → Apie → Tavo privatumas parodo viską, kas palieka tavo telefoną.' },
];

function HelpPage() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400 px-1">{L('Everything in the app, in plain words.', 'Viskas apie programėlę paprastais žodžiais.')}</p>
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] divide-y divide-white/[0.06]">
        {(isLt() ? HELP_LT : HELP.map((h) => ({ ...h, title: tr(h.title), text: tr(h.text) }))).map((h) => (
          <div key={h.title} className="flex gap-3 px-4 py-3.5">
            <span className="shrink-0 w-9 h-9 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
              <Icon name={h.icon} size={18} />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-bold text-white">{h.title}</span>
              <span className="block text-[13px] text-slate-300 leading-relaxed mt-0.5">{h.text}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Light / Dark / Automatic cards with a mini preview of each. */
export function ThemePicker() {
  const [prefs, setPrefs] = usePrefs();
  return (
        <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label={t('appearance.theme')}>
      {THEME_CARDS.map((c) => {
        const on = prefs.theme === c.id;
        return (
          <button
            key={c.id}
            role="radio"
            aria-checked={on}
            onClick={() => setPrefs({ theme: c.id })}
            className={`rounded-2xl border-2 p-2 transition ${on ? 'border-amber-400' : 'border-white/10 hover:border-white/25'}`}
          >
            <span className="block h-20 rounded-xl p-2 space-y-1.5 overflow-hidden" style={{ background: c.bg }}>
              {c.card ? (
                <>
                  <span className="block h-4 rounded-md" style={{ background: c.card }} />
                  <span className="block h-1.5 w-3/4 rounded" style={{ background: c.line }} />
                  <span className="block h-1.5 w-1/2 rounded" style={{ background: c.line }} />
                </>
              ) : null}
            </span>
            <span className="mt-2 flex items-center justify-center gap-1.5 text-sm font-bold text-white">
              {on && <Icon name="✓" size={14} strokeWidth={3} className="text-amber-400" />}
              {t(c.key)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
