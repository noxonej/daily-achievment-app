import { useApp } from '../store/AppContext';
import { t } from '../lib/prefs';
import { todayKey } from '../lib/date';
import { MOODS } from '../lib/mood';
import { Icon } from './Icon';
import { L } from '../lib/lang';


/** One-tap daily mood check-in. Seeing mood next to habits over time shows what actually helps. */
export function MoodCheckIn() {
  const { state, dispatch } = useApp();
  const key = todayKey();
  const mood = state.moods?.[key];
  const picked = MOODS.find((m) => m.value === mood);

  return (
    <div className="mood-card rounded-2xl p-4">
      <p className="text-sm font-semibold text-white mb-3">
        {picked ? (
          <>
            {L('Feeling ', 'Šiandien jautiesi: ')}
            <span className={picked.color}>{t(`mood.${picked.value}` as 'mood.1').toLowerCase()}</span>
            {L(' today', '')}
          </>
        ) : (
          t('mood.question')
        )}
      </p>
      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={L('Mood', 'Nuotaika')}>
        {MOODS.map((m) => {
          const on = m.value === mood;
          const label = t(`mood.${m.value}` as 'mood.1');
          return (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={t(`mood.${m.value}` as 'mood.1')}
              // Tap a face to pick it; tap the picked one again to clear it.
              onClick={() => dispatch({ type: 'SET_MOOD', date: key, mood: on ? null : m.value })}
              className={`flex flex-col items-center gap-1 rounded-xl border-2 py-2.5 transition-[transform,opacity,background-color,border-color,box-shadow,filter] duration-200 [-webkit-tap-highlight-color:transparent] ${
                on ? `${m.chosen} -translate-y-0.5` : mood ? 'border-transparent opacity-45 grayscale-[60%]' : 'border-white/10'
              }`}
            >
              <Icon name={m.icon} size={26} className={`${m.color} ${on ? 'animate-check' : ''}`} strokeWidth={on ? 2.4 : 2} />
              {/* Long words (German "Schrecklich") get a smaller size instead of breaking mid-word. */}
              <span className={`max-w-full px-0.5 text-center leading-tight font-semibold hyphens-auto [overflow-wrap:break-word] ${label.length > 9 ? 'text-[8.5px] tracking-tight' : label.length > 8 ? 'text-[9px] tracking-tight' : 'text-[10px]'} ${on ? 'text-white' : 'text-slate-400'}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
