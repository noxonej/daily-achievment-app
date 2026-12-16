import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackToClose } from '../lib/backstack';
import { t } from '../lib/prefs';
import { doneByHand } from '../store/reducer';
import { useApp } from '../store/AppContext';
import { ownership } from '../store/reducer';
import { todayKey } from '../lib/date';
import { boxPool, findItem, normalizeLook } from '../data/avatar';
import { boxOdds, boxTier, rewardInfo, rollBox, type BoxReward } from '../lib/dailyBox';
import { TIER, tierLabel } from '../lib/tiers';
import { L, Lf } from '../lib/lang';
import { Modal } from './Modal';
import { Coin } from './Coin';
import { PixelBurst } from './fx/PixelBurst';
import { useDailyResetLabel } from '../lib/useResetCountdown';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { PARTS, boxParts, worldOf } from '../world/catalog';
import { finishThumb, rimThumb } from '../world/px/sprite';
import { Gift } from './fx/Gift';
import { giftUrl } from './fx/GiftSprite';
import { OpenBurst, PrizeHalo, StageLight } from './fx/RewardFx';

/** The daily box art (kept for other screens): the pixel gift on its plinth. */
export function BoxArt(props: { size?: number; glow?: boolean; sparkle?: boolean; lid?: 'on' | 'off'; locked?: boolean }) {
  return <Gift size={props.size} locked={props.locked} phase={props.lid === 'off' ? 'open' : props.glow ? 'ready' : 'idle'} />;
}

/**
 * Today screen card (redesigned 2026-11-16): the box is the hero, sitting on its own lit plinth.
 * Unlock by finishing one quest, open once per day.
 */
export function DailyBoxCard() {
  const { state } = useApp();
  const [opening, setOpening] = useState(false);
  const resetLabel = useDailyResetLabel();
  const today = todayKey();
  const doneToday = doneByHand(state.dayLogs[today]);
  const opened = state.dailyBox?.lastOpened === today;
  const ready = !opened && doneToday > 0;
  const last = opened ? (state.dailyBox.lastReward as BoxReward | null) : null;
  const info = last ? rewardInfo(last) : null;

  return (
    <>
      <div className={`dbox-card relative overflow-hidden rounded-[24px] p-3 flex items-center gap-3.5 ${ready ? 'is-ready' : ''}`}>
        <button
          onClick={() => ready && setOpening(true)}
          disabled={!ready}
          aria-label={ready ? L('Open the daily box', 'Atidaryti dienos dėžutę') : L('Daily box', 'Dienos dėžutė')}
          className="dbox-stage shrink-0 w-[92px] h-[92px] rounded-[18px] flex items-end justify-center pb-1"
        >
          <Gift size={80} phase={ready ? 'ready' : opened ? 'opened' : 'idle'} locked={!ready && !opened} />
        </button>
        <div className="flex-1 min-w-0 py-1">
          <p className="px-label text-[9px] text-amber-300">{t('box.title')}</p>
          {opened && info ? (
            <>
              <p className="mt-1.5 font-display text-[16px] font-semibold text-white leading-snug truncate">
                <Icon name={info.icon} size="1.05em" className={`icon-inline ${info.tone}`} />
                {last?.kind === 'cosmetic' ? findItem(last.itemId)?.name ?? info.title : info.title}
              </p>
              <p className="mt-0.5 text-[12px] text-slate-400">{t('box.next', { t: resetLabel })}</p>
            </>
          ) : ready ? (
            <>
              <p className="mt-1.5 font-display text-[16px] font-semibold text-white leading-snug">{t('box.ready')}</p>
              <p className="mt-0.5 text-[12px] text-slate-400 leading-snug">{t('box.readySub')}</p>
            </>
          ) : (
            <>
              <p className="mt-1.5 font-display text-[16px] font-semibold text-white leading-snug">{t('box.locked')}</p>
              <p className="mt-0.5 text-[12px] text-slate-400 leading-snug">{t('box.lockedSub')}</p>
            </>
          )}
        </div>
        {ready && (
          <button onClick={() => setOpening(true)} className="shrink-0 self-center rounded-full bg-amber-600 hover:bg-amber-500 text-[#fff] text-[14px] font-bold px-4 py-2.5 active:scale-95 transition">
            {t('box.open')}
          </button>
        )}
      </div>
      {/* Rendered on <body> so no card animation underneath can show through or clip it. */}
      {opening && createPortal(<BoxOpening onClose={() => setOpening(false)} />, document.body)}
    </>
  );
}

type Phase = 'charge' | 'burst' | 'reveal' | 'collect';

/** When each knock of the build-up starts, as a share of the build-up (must match gift-knock-* in index.css). */
const KNOCKS: Record<'everyday' | 'rare' | 'mythic', number[]> = { everyday: [0.18, 0.46], rare: [0.12, 0.34, 0.56], mythic: [0.08, 0.26, 0.44, 0.62] };
/** The open moment: hit-frame, three lid frames and the debris, before the prize rises. */
const BURST_MS = 460;

const reduced = () => document.documentElement.dataset.motion === 'reduce' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Opening the box (rebuilt 2026-12-08). One tap on Today starts it; the build-up depends on how
 * rare the prize is (lib/tiers.ts): Everyday is quick, Rare shakes more, Mythic holds longer and
 * gets rays and pixel confetti. Light leaks from the lid in the prize's colour as the tease.
 * Skip is there from the first frame, and a tap anywhere jumps to the prize. With reduced motion
 * it fades straight to the prize. The prize is saved on the first tap, so skipping or closing
 * can't re-roll it.
 */
export function BoxOpening({ onClose }: { onClose: () => void }) {
  const { state, stats, dispatch } = useApp();
  const [reward] = useState<BoxReward>(() =>
    rollBox(boxPool(ownership(state, stats)), Math.random, { parts: boxParts(worldOf(state)).map((p) => ({ id: p.id, name: p.name })), shields: state.streakShields ?? 0 }),
  );
  const tier = boxTier(reward);
  const T = TIER[tier];
  // Anticipation grows with rarity: the latch, then the seam filling with light, then the lid.
  const charge = T.chargeMs + 450;
  const [phase, setPhase] = useState<Phase>(() => (reduced() ? 'collect' : 'charge'));
  const [leaving, setLeaving] = useState(false);
  const [odds, setOdds] = useState(false);
  const timers = useRef<number[]>([]);
  const saved = useRef(false);

  useEffect(() => {
    if (!saved.current) {
      saved.current = true;
      dispatch({ type: 'OPEN_DAILY_BOX', reward });
    }
    if (phase !== 'charge') return;
    // Draw and decode the open-crate frames now, so the burst itself never waits on them.
    for (const u of [giftUrl('lidMid'), giftUrl('lidOpen'), giftUrl('base', { open: true })]) {
      const img = new Image();
      img.src = u;
      img.decode?.().catch(() => {});
    }
    const buzz = (ms: number, pattern: number | number[]) =>
      timers.current.push(
        window.setTimeout(() => {
          try {
            navigator.vibrate?.(pattern);
          } catch {
            // optional
          }
        }, ms),
      );
    // a tap on the phone each time the crate lands, then a thump when it bursts open
    KNOCKS[tier].forEach((k, i) => buzz(charge * (k + 0.07), 16 + i * 8));
    buzz(charge, tier === 'mythic' ? [50, 40, 80] : 45);
    const at = (ms: number, p: Phase) => timers.current.push(window.setTimeout(() => setPhase(p), ms));
    at(charge, 'burst');
    at(charge + BURST_MS, 'reveal');
    at(charge + BURST_MS + (tier === 'mythic' ? 1300 : tier === 'rare' ? 700 : 450), 'collect');
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function skip() {
    timers.current.forEach(clearTimeout);
    setPhase('collect');
  }
  function close() {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onClose, 200);
  }
  useBackToClose(true, close);

  const info = rewardInfo(reward);
  const item = reward.kind === 'cosmetic' ? findItem(reward.itemId) : undefined;
  const shown = phase === 'reveal' || phase === 'collect';
  const coins = reward.kind === 'shards' ? reward.amount : 0;

  return (
    <div
      data-overlay
      className={`theme-dark box-stage box-tier-${tier} fixed inset-0 z-[80] flex flex-col items-center justify-center px-6 ${leaving ? 'box-leave' : 'backdrop-in'}`}
      style={{ ['--tier' as string]: T.hex, ['--shakes' as string]: T.shakes, ['--charge' as string]: `${charge}ms` }}
      onClick={() => !shown && skip()}
    >
      <StageLight tint={T.hex} lit={phase !== 'charge'} />
      <span className="box-stage-floor" aria-hidden="true" />
      <span className={`box-vignette ${phase === 'charge' ? 'on' : phase === 'burst' ? 'off' : ''}`} aria-hidden="true" />
      <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] inset-x-3 flex items-center justify-between">
        <button onClick={(e) => (e.stopPropagation(), setOdds(true))} aria-label={L('Box odds', 'Dėžutės tikimybės')} className="w-11 h-11 flex items-center justify-center rounded-full text-slate-300 hover:bg-white/10">
          <Icon name="ℹ" size={20} />
        </button>
        {shown ? (
          <button onClick={close} aria-label={L('Close', 'Uždaryti')} className="w-11 h-11 flex items-center justify-center rounded-full text-slate-300 hover:bg-white/10">
            <Icon name="✕" size={20} />
          </button>
        ) : (
          <button onClick={(e) => (e.stopPropagation(), skip())} className="h-11 px-4 rounded-full text-[13px] font-semibold text-slate-200 bg-white/10">
            {L('Skip', 'Praleisti')}
          </button>
        )}
      </div>

      {/* One cell: the crate stays, the prize rises out of it. */}
      <div className={`box-cell relative grid place-items-center ${phase === 'charge' ? 'cam-charge' : phase === 'burst' ? 'cam-burst' : ''}`} aria-live="polite">
        {shown && tier !== 'everyday' && <span className="box-rays [grid-area:1/1]" aria-hidden="true" />}
        {!shown && <span className={`box-aura ${phase === 'charge' ? 'on' : 'flare'}`} aria-hidden="true" />}
        <div className={`box-gift [grid-area:1/1] ${shown ? 'is-done' : ''}`}>
          {phase === 'burst' && <OpenBurst color={T.hex} coins={coins ? 10 : 0} />}
          {/* pixel debris thrown out of the crate's mouth the moment it opens */}
          <span className="pointer-events-none absolute -inset-[140px]" aria-hidden="true">
            <PixelBurst colors={[T.hex, '#ffffff', '#fff3c4']} count={tier === 'mythic' ? 48 : tier === 'rare' ? 32 : 20} y={0.47} fire={phase === 'charge' ? 0 : 1} />
          </span>
          <Gift size={220} phase={phase === 'charge' ? 'charge' : shown ? 'opened' : 'open'} />
        </div>
        {shown && (
          <div className="[grid-area:1/1] relative flex flex-col items-center text-center box-prize-in">
            <PixelBurst colors={tier === 'mythic' ? ['#fcd34d', '#fde68a', '#f472b6', '#a78bfa', '#fff'] : [T.hex, '#ffffff']} count={tier === 'mythic' ? 56 : tier === 'rare' ? 28 : 14} fire={phase === 'reveal' || phase === 'collect' ? 1 : 0} />
            {tier === 'mythic' && <PrizeHalo color={T.hex} big />}
            {item ? (
              <div className="prize-card relative rounded-[28%] p-1.5" style={{ background: 'linear-gradient(160deg,#fde68a,#d4a017)', boxShadow: '0 24px 50px -20px #000' }}>
                <Avatar look={{ ...normalizeLook(state.character), [item.slot]: item.id }} size={170} />
              </div>
            ) : (
              <div className="prize-card relative w-36 h-36 rounded-[30%] flex items-center justify-center ring-1" style={{ background: `radial-gradient(70% 70% at 50% 35%, color-mix(in oklab, ${T.hex} 30%, #1b2233), #121826)`, ['--tw-ring-color' as string]: `color-mix(in oklab, ${T.hex} 55%, transparent)` }}>
                <PrizeArt reward={reward} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className={`box-copy mt-6 min-h-[168px] flex flex-col items-center text-center ${shown ? 'on' : 'opacity-0'}`}>
        <p className="px-label text-[10px]" style={{ color: T.hex }}>{item ? L('Mythic · daily box exclusive', 'Mitinis · tik iš dienos dėžutės') : tierLabel(tier)}</p>
        <p className="font-display text-3xl font-semibold text-white mt-2">{item ? item.name : coins ? <CountUp to={coins} run={phase === 'collect'} /> : info.title}</p>
        <p className="text-sm text-slate-300 mt-1.5 max-w-xs">{info.text}</p>
        <div className="flex gap-2.5 mt-6">
          {item && (
            <button
              onClick={() => {
                dispatch({ type: 'EQUIP_COSMETIC', slot: item.slot, itemId: item.id });
                close();
              }}
              className="rounded-2xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold px-5 h-12"
            >
              {L('Wear it', 'Užsidėti')}
            </button>
          )}
          <button onClick={close} className="rounded-2xl bg-white/10 border border-white/10 text-white font-semibold px-6 h-12">
            {L('Collect', 'Pasiimti')}
          </button>
        </div>
        <p className="text-xs text-slate-400 mt-4">{L('Come back tomorrow for another box.', 'Grįžk rytoj kitos dėžutės.')}</p>
      </div>
      {odds && <OddsSheet onClose={() => setOdds(false)} />}
    </div>
  );
}

function CountUp({ to, run }: { to: number; run: boolean }) {
  const [n, setN] = useState(run ? 0 : to);
  useEffect(() => {
    if (!run || reduced()) {
      setN(to);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 600);
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, run]);
  return <>{Lf(`+${n} coins`, `+${n} monetų`, '+{0} coins', [n])}</>;
}

/** Prize-specific art: a pile of pixel coins for coins, the pixel chest, and so on. */
function PrizeArt({ reward }: { reward: BoxReward }) {
  if (reward.kind === 'shards') {
    const n = reward.amount >= 100 ? 5 : reward.amount >= 50 ? 4 : 3;
    const spots = [
      [30, 0],
      [6, 0],
      [54, 0],
      [18, 30],
      [42, 30],
    ];
    return (
      <span className="relative block w-24 h-20" aria-hidden="true">
        {spots.slice(0, n).map(([left, bottom], i) => (
          <span key={i} className="absolute" style={{ left: `${left}%`, bottom: `${bottom}%` }}>
            <Coin size={40} shine={i === n - 1} />
          </span>
        ))}
      </span>
    );
  }
  if (reward.kind === 'part') {
    // The real thing where we can draw it: a rim close-up, a rim metal, a paint finish.
    const part = PARTS.find((p) => p.id === reward.partId);
    const src = part?.kind === 'rim' ? rimThumb(part.value, 'silver') : part?.kind === 'rimColor' ? rimThumb('race5', part.value) : part?.kind === 'finish' ? finishThumb('#2f62d6', part.value) : null;
    if (src) return <img src={src} alt="" className="px-art w-24 h-auto" draggable={false} />;
  }
  const info = rewardInfo(reward);
  return <Icon name={info.icon} size={68} strokeWidth={1.8} className={info.tone} />;
}

/** Odds of every prize. The box is free and earned by doing a quest, never sold. */
function OddsSheet({ onClose }: { onClose: () => void }) {
  const odds = boxOdds();
  return (
    <Modal open onClose={onClose} title={L('What’s in the box', 'Kas yra dėžutėje')}>
      <p className="text-sm text-slate-300 mb-3">
        {L(
          'The box is free: it opens once a day after you finish a quest yourself. It is never sold. These are the real chances:',
          'Dėžutė nemokama: ji atsidaro kartą per dieną, kai pats atlieki užduotį. Ji niekada neparduodama. Štai tikros tikimybės:',
        )}
      </p>
      {(['everyday', 'rare', 'mythic'] as const).map((tier) => (
        <div key={tier} className="mb-3">
          <p className="px-label text-[10px] mb-1" style={{ color: TIER[tier].hex }}>
            {tierLabel(tier)} · {Math.round(odds.filter((o) => o.tier === tier).reduce((s, o) => s + o.pct, 0))}%
          </p>
          <ul className="space-y-1">
            {odds
              .filter((o) => o.tier === tier)
              .map((o, i) => (
                <li key={i} className="flex items-center justify-between text-[13px] text-slate-200">
                  <span>{o.reward.kind === 'cosmetic' ? L('Mythic cosmetic', 'Mitinis daiktas') : rewardInfo(o.reward).title}</span>
                  <span className="tabular-nums text-slate-400">{o.pct}%</span>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </Modal>
  );
}
