import { useRef, useState } from 'react';
import { Fire } from '../components/fx/Fire';
import { compactNum } from '../lib/num';
import { locale } from '../lib/locale';
import { InfoTip } from '../components/Guide';
import { useApp } from '../store/AppContext';
import { Segmented } from '../components/Segmented';
import { HeaderIconButton, PageHeader } from '../components/PageHeader';
import { IrlStatsCard } from '../components/stats/IrlStatsCard';
import { InviteCard } from '../components/InviteCard';
import { Avatar } from '../components/Avatar';
import { Coin } from '../components/Coin';
import { CoinSheet } from '../components/CoinSheet';
import { RankBadge } from '../components/RankBadge';
import { rankForLevel, rarityLabel } from '../lib/ranks';
import { Icon } from '../components/Icon';
import { StatsView } from './StatsView';
import { AchievementsView } from './AchievementsView';
import { DiaryView } from './DiaryView';
import { FriendsView } from './FriendsView';
import { ShowcaseEditor } from '../components/ShowcaseView';
import { SquadsView } from './SquadsView';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useIntent } from '../lib/intents';
import { useFriends } from '../lib/friends';
import { settings } from '../lib/settingsNav';
import { t } from '../lib/prefs';
import { wardrobe } from '../lib/wardrobe';
import { levelFromTotalXp, titleForLevel } from '../lib/xp';
import { MAX_SHIELDS, SHIELD_PRICE } from '../lib/stats';
import { seasonLabel, seasonTheme } from '../lib/seasons';
import { L, Lp, Lf } from '../lib/lang';

type Section = 'stats' | 'badges' | 'friends' | 'squads' | 'diary';

/** Profile hub: your character and level up top, then stats, badges and your diary. Settings open from the gear. */
export function YouView() {
  const { state, stats, dispatch } = useApp();
  const shields = state.streakShields ?? 0;
  const canBuyShield = shields < MAX_SHIELDS;
  const trophies = Object.entries(state.seasonClaims ?? {}).filter(([, t]) => t.includes(2)).map(([k]) => k).sort();
  const wantFriends = useIntent('you-friends');
  const wantDiary = useIntent('you-diary');
  const wantSquads = useIntent('you-squads');
  const [section, setSection] = useState<Section>(wantFriends ? 'friends' : wantSquads ? 'squads' : wantDiary ? 'diary' : 'stats');
  const [coinInfo, setCoinInfo] = useState(false);
  const { xpIntoLevel, xpForNextLevel } = levelFromTotalXp(stats.totalXp);
  const friendRequests = useFriends().requests.length;
  const name = state.profile?.name;
  const [showcase, setShowcase] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  function pickSection(next: Section) {
    setSection(next);
    const el = tabsRef.current;
    if (!el) return;
    // Bring the tabs up to their pinned spot, so the new section starts right under them.
    const pinnedTop = parseFloat(getComputedStyle(el).top) || 0;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - pinnedTop, behavior: 'smooth' });
  }

  return (
    <div>
      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
        {/* Same header as every other tab; Settings lives here, in one place (2026-12-02). */}
        <PageHeader eyebrow={t('you.eyebrow')} title={t('nav.you')} right={<HeaderIconButton icon="⚙" label={t('settings.title')} onClick={() => settings.open()} />} />
        {/* Pearl profile card: the one light panel in the app, so You feels like your own page. */}
        <div className="profile-card relative overflow-hidden rounded-[32px] p-5 pb-4">
          <span className="mood-orb -top-24 -left-20 w-72 h-72 opacity-60" aria-hidden="true" />
          <div className="relative flex items-start gap-2">
            <div className="flex-1 min-w-0">
              <p className="pc-sub flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em]">
                <RankBadge rank={rankForLevel(stats.level)} size={18} className="-my-1" />
                {titleForLevel(stats.level)}
                {rankForLevel(stats.level).index > 0 && <span className="normal-case tracking-normal font-semibold opacity-75">· {rarityLabel(rankForLevel(stats.level).index)}</span>}
              </p>
              <p className="pc-ink font-display text-[28px] font-medium tracking-tight leading-tight truncate">{name || t('you.profile')}</p>
            </div>
            <span className="pc-ink mt-1">
              <InfoTip
                align="right"
                title={t('you.infoTitle')}
                text={t('you.infoText')}
              />
            </span>
          </div>

          <div className="relative mt-3 flex items-center gap-4">
            <button onClick={() => wardrobe.open()} className="relative shrink-0 rounded-[28%] transition-transform active:scale-95" aria-label={t('you.wardrobe')}>
              <Avatar look={state.character} size={112} alive className="drop-shadow-[0_22px_30px_rgba(40,25,10,0.35)]" />
              <span className="pc-chip absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full px-2.5 py-0.5 text-[11px] font-black whitespace-nowrap tabular-nums">LV {stats.level}</span>
            </button>
            <div className="flex-1 min-w-0 grid grid-cols-2 gap-x-2.5 gap-y-3">
              <BigStat value={stats.currentStreak} label={t('you.streak')} icon={<Fire size={16} lit={stats.currentStreak > 0} intensity={stats.currentStreak >= 30 ? 3 : stats.currentStreak >= 7 ? 2 : 1} />} />
              <BigStat value={stats.availableShards} label={t('you.shards')} icon={<Coin size={13} />} onTap={() => setCoinInfo(true)} />
              <BigStat value={stats.chestsAvailable} label={t('you.chests')} icon={<Icon name="df:chest" size={14} />} pulse={stats.chestsAvailable > 0} />
              <BigStat value={stats.totalQuestsCompleted} label={t('you.quests')} icon={<Icon name="✓" size={14} />} />
            </div>
          </div>

          <div className="relative mt-5">
            <div className="flex items-baseline justify-between text-[11px] font-semibold tabular-nums">
              <span className="pc-ink">{Lf(`Level ${stats.level + 1}`, `${stats.level + 1} lygis`, 'Level {0}', [stats.level + 1])}</span>
              <span className="pc-sub">
                {xpIntoLevel.toLocaleString(locale())} / {xpForNextLevel.toLocaleString(locale())} XP
              </span>
            </div>
            <div className="pc-track mt-1.5 h-1.5 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-[var(--mood2)] bar-in" style={{ width: `${Math.max(3, (xpIntoLevel / xpForNextLevel) * 100)}%` }} />
            </div>
          </div>

          {((state.streakShields ?? 0) > 0 || (state.questSwaps ?? 0) > 0 || (state.skipPasses ?? 0) > 0) && (
            <div className="relative flex flex-wrap gap-1.5 mt-3 text-[11px] font-semibold">
              {(state.streakShields ?? 0) > 0 && (
                <span className="pc-pill flex items-center gap-1 rounded-full px-2.5 py-1">
                  <Icon name="🛡" size={12} />
                  {state.streakShields} {Lp(state.streakShields ?? 0, ['streak shield', 'streak shields'], ['serijos skydas', 'serijos skydai', 'serijos skydų'])}
                </span>
              )}
              {(state.questSwaps ?? 0) > 0 && (
                <span className="pc-pill flex items-center gap-1 rounded-full px-2.5 py-1">
                  <Icon name="🔁" size={12} />
                  {state.questSwaps} {Lp(state.questSwaps ?? 0, ['quest swap', 'quest swaps'], ['užduoties keitimas', 'užduoties keitimai', 'užduoties keitimų'])}
                </span>
              )}
              {(state.skipPasses ?? 0) > 0 && (
                <span className="pc-pill flex items-center gap-1 rounded-full px-2.5 py-1">
                  <Icon name="⏭" size={12} />
                  {state.skipPasses} {Lp(state.skipPasses ?? 0, ['skip pass', 'skip passes'], ['praleidimo bilietas', 'praleidimo bilietai', 'praleidimo bilietų'])}
                </span>
              )}
            </div>
          )}
          {trophies.length > 0 && (
            <div className="relative flex flex-wrap gap-1.5 mt-3 text-[11px] font-semibold">
              {trophies.map((k) => (
                <span key={k} className="pc-pill flex items-center gap-1 rounded-full px-2.5 py-1" title={t('you.seasonGold', { x: seasonLabel(k) })} style={{ color: seasonTheme(k).color }}>
                  <Icon name="🏆" size={12} />
                  {seasonLabel(k).split(' · ')[1]}
                </span>
              ))}
            </div>
          )}
          {canBuyShield && stats.currentStreak >= 3 && (
            <button
              onClick={() => dispatch({ type: 'BUY_STREAK_SHIELD' })}
              disabled={stats.availableShards < SHIELD_PRICE}
              className="pc-pill relative mt-3 w-full flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold disabled:opacity-50"
            >
              <span className="flex items-center gap-2">
                <Icon name="🛡" size={16} />
                <span>
                  <span className="block font-bold">{Lf(`Protect your ${stats.currentStreak}-day streak`, `Apsaugok savo ${stats.currentStreak} d. seriją`, 'Protect your {0}-day streak', [stats.currentStreak])}</span>
                  <span className="block opacity-70">{Lf(`A shield saves it if you miss a day (${shields}/${MAX_SHIELDS})`, `Skydas ją išsaugos, jei praleisi dieną (${shields}/${MAX_SHIELDS})`, 'A shield saves it if you miss a day ({0}/{1})', [shields, MAX_SHIELDS])}</span>
                </span>
              </span>
              <span className="flex items-center gap-1 font-bold whitespace-nowrap">
                <Coin size={14} />
                {SHIELD_PRICE}
              </span>
            </button>
          )}
          <button onClick={() => wardrobe.open()} className="pc-cta relative mt-4 w-full flex items-center justify-center gap-2 rounded-full font-bold py-3.5">
            <Icon name="👕" size={18} />
            {stats.chestsAvailable > 0
              ? Lf(`Customize · open ${stats.chestsAvailable} ${stats.chestsAvailable === 1 ? 'chest' : 'chests'}`, `Pritaikyk · atidaryk skrynių: ${stats.chestsAvailable}`, 'Customize · open {0} {0|chest|chests}', [stats.chestsAvailable])
              : t('you.customize')}
          </button>
          <button onClick={() => setShowcase(true)} className="pc-pill relative mt-2 w-full flex items-center justify-center gap-2 rounded-full text-[13px] font-semibold py-2.5">
            <Icon name="🏠" size={15} />
            {L('Your showcase · what friends see', 'Tavo vitrina · ką mato draugai')}
          </button>
        </div>

        <IrlStatsCard />
      </div>

      {/* The section tabs stay pinned under the top bar while you scroll, and tapping one brings
          its content into view, so it never opens somewhere below the fold (2026-12-02). */}
      <div ref={tabsRef} className="sticky z-20 top-[calc(60px+env(safe-area-inset-top))] mt-4 bg-canvas/80 backdrop-blur-xl">
        <div className="max-w-2xl mx-auto px-4 py-2">
          <Segmented
            value={section}
            onChange={pickSection}
            options={[
              { id: 'stats', label: t('you.stats'), icon: '📊' },
              { id: 'badges', label: t('you.badges'), icon: '🎖' },
              { id: 'friends', label: t('you.friends'), icon: '🤝', badge: friendRequests },
              { id: 'squads', label: L('Squads', 'Komandos'), icon: '⚔' },
              { id: 'diary', label: t('you.diary'), icon: '📕' },
            ]}
          />
        </div>
      </div>
      {showcase && <ShowcaseEditor onClose={() => setShowcase(false)} />}
      <div key={section} className="animate-view-right">
        {section === 'stats' && <StatsView embedded />}
        {section === 'badges' && <AchievementsView embedded />}
        {section === 'diary' && <DiaryView />}
        {section === 'squads' && (
          <ErrorBoundary name="Squads">
            <SquadsView />
          </ErrorBoundary>
        )}
        {section === 'friends' && (
          <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
            {/* Invites belong with friends, not on top of the whole profile page. */}
            <InviteCard onConnect={() => document.querySelector('[data-friends-connect]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
            <ErrorBoundary name="Friends">
              <FriendsView />
            </ErrorBoundary>
          </div>
        )}
      </div>
      <CoinSheet open={coinInfo} onClose={() => setCoinInfo(false)} />
    </div>
  );
}

function BigStat({ value, label, icon, pulse, onTap }: { value: number; label: string; icon: React.ReactNode; pulse?: boolean; onTap?: () => void }) {
  const Tag = onTap ? 'button' : 'div';
  return (
    <Tag onClick={onTap} className={`relative min-w-0 text-left ${onTap ? 'active:scale-95 transition-transform' : ''}`}>
      {pulse && <span className="absolute top-0.5 right-0 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />}
      <p className="pc-ink num-px text-[38px] truncate" title={value.toLocaleString(locale())}>{compactNum(value)}</p>
      <p className="pc-sub mt-1 flex items-center gap-1 text-[11px] font-semibold truncate">
        <span className="shrink-0 opacity-80 hidden min-[360px]:inline">{icon}</span>
        {label}
      </p>
    </Tag>
  );
}
