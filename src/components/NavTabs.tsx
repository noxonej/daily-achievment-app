import { Icon } from './Icon';
import { t } from '../lib/prefs';
import { Avatar } from './Avatar';
import { useApp } from '../store/AppContext';
import { tabIsNew, tabUnlocked } from '../lib/unlocks';
import './navTabs.css';

/** 'plan' is still a screen (opened from Today) but no longer has its own tab. 'coach' has no tab for now (2026-11-17): it comes back later as a premium feature. */
export type ViewId = 'today' | 'plan' | 'quests' | 'world' | 'money' | 'coach' | 'you';

const TABS = [
  { id: 'today', icon: 'df:today' },
  { id: 'quests', icon: 'df:quests' },
  { id: 'world', icon: '🏠' },
  { id: 'money', icon: 'df:money' },
  { id: 'you', icon: 'avatar' },
] as const;

interface NavTabsProps {
  active: ViewId;
  onChange: (v: ViewId) => void;
}

/** Keep tap targets still while the selection moves between them. Plan belongs to Today. */
export function NavTabs({ active, onChange }: NavTabsProps) {
  const { state, stats } = useApp();
  const tabs = TABS.filter((tab) => tabUnlocked(state, tab.id));
  const selected = tabs.findIndex((tab) => tab.id === (active === 'plan' ? 'today' : active));

  function navigate(tab: ViewId) {
    if (tab !== active) return onChange(tab);
    const reduced = document.documentElement.dataset.motion === 'reduce';
    window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
  }

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 pointer-events-none px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="dock nav-tabs pointer-events-auto max-w-md mx-auto h-[62px]">
        {selected >= 0 && (
          <span
            className="nav-tabs__selection"
            style={{ width: `${100 / tabs.length}%`, transform: `translateX(${selected * 100}%)` }}
            aria-hidden="true"
          />
        )}
        {tabs.map((tab, index) => {
          const isActive = index === selected;
          const label = t(`nav.${tab.id}`);
          const fresh = !isActive && tabIsNew(state, tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.id)}
              aria-label={fresh ? t('nav.newAria', { x: label }) : label}
              aria-current={isActive ? 'page' : undefined}
              className="nav-tabs__button"
            >
              <span className="nav-tabs__icon" aria-hidden="true">
                {tab.icon === 'avatar' ? (
                  <>
                    <Avatar look={state.character} size={23} />
                    {stats.chestsAvailable > 0 && (
                      <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-raised" />
                    )}
                  </>
                ) : (
                  <Icon name={tab.icon} size={22} strokeWidth={isActive ? 2.3 : 1.9} />
                )}
              </span>
              <span className="max-w-full truncate">{label}</span>
              {fresh && (
                <span className="nav-tabs__new" aria-hidden="true">
                  {t('nav.new')}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
