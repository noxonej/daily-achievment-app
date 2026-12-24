import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flag, Map, PanelsTopLeft, Check } from 'lucide-react';
import { formatShortDate, todayKey } from '../../lib/date';
import { journeyFrom, STOPS, unlockedView } from '../../lib/journey';
import { L, Lf } from '../../lib/lang';
import { realDone } from '../../lib/questTrack';
import { useApp } from '../../store/AppContext';
import { Modal } from '../Modal';
import { CharacterSprite } from '../../world/char/CharacterSprite';
import { useReducedMotion } from '../../lib/prefs';
import { HEIGHT, paintPanorama, trail, WIDTH } from '../../lib/panorama';
import './journey.css';

function place(chapter: number) {
  return [
    L('Beacon Bay', 'Švyturio įlanka'),
    L('Pine Ridge', 'Pušų kalnagūbris'),
    L('Violet City', 'Violetinis miestas'),
    L('Star Summit', 'Žvaigždžių viršūnė'),
  ][chapter % 4];
}

function Landscape({ chapter, steps }: { chapter: number; steps: number }) {
  const { state } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [walking, setWalking] = useState(false);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) paintPanorama(ctx, chapter);
  }, [chapter]);

  return (
    <div className="journey-scene">
      <canvas ref={canvas} aria-hidden="true" width={WIDTH} height={HEIGHT} />
      <span className="journey-light" aria-hidden="true" />
      <div className="journey-label">
        <span><Map size={13} /> {Lf(`Chapter ${chapter + 1}`, `${chapter + 1} skyrius`, 'Chapter {0}', [chapter + 1])}</span>
        <strong>{place(chapter)}</strong>
      </div>
      <span className="journey-count">{steps}/{STOPS} <ChevronRight size={15} /></span>
      <div className="journey-trail" aria-hidden="true">
        {trail.map((height, i) => (
          <span key={i} style={{ top: `${100 * height / HEIGHT}%`, left: `${i * 100 / STOPS}%` }}
            className={`journey-dot ${i <= steps ? 'reached' : ''}`}>
            {i === STOPS && steps < STOPS && <Flag size={17} fill="#ffb365" />}
          </span>
        ))}
        <div className="journey-walker"
          onTransitionStart={event => { if (event.propertyName === 'left') setWalking(true); }}
          onTransitionEnd={event => { if (event.propertyName === 'left') setWalking(false); }}
          onTransitionCancel={() => setWalking(false)}
          style={{ left: `${steps * 100 / STOPS}%`, top: `${100 * trail[steps] / HEIGHT}%` }}>
          <CharacterSprite look={state.character} base={walking && !reduced ? 'walk' : 'idle'} />
        </div>
      </div>
    </div>
  );
}

export function Journey() {
  const { state, dispatch } = useApp();
  const today = todayKey();
  const { days, chapter, steps, moved } = useMemo(() => journeyFrom(state.dayLogs, today), [state.dayLogs, today]);
  const [selected, setSelected] = useState<number | null>(null);
  const page = Math.min(chapter, selected ?? chapter);
  const dates = days.slice(page * STOPS, (page + 1) * STOPS);
  const title = L('Your journey', 'Tavo kelionė');
  const pinned = unlockedView(state.prefs?.journeyWindow, days.length) === page;
  return (
    <>
      <button type="button" className="journey-open" onClick={() => setSelected(chapter)} aria-haspopup="dialog">
        <span className="sr-only">{title}</span>
        <Landscape key={chapter} chapter={chapter} steps={steps} />
        {steps === STOPS && state.prefs?.journeyWindow !== chapter && (
          <span className="journey-earned"><PanelsTopLeft size={17} /> {L('Room view unlocked', 'Atrakinai naują vaizdą pro langą')} <ChevronRight size={16} /></span>
        )}
      </button>
      <Modal open={selected !== null} onClose={() => setSelected(null)} title={title}>
        <div className="journey-book">
          <Landscape key={page} chapter={page} steps={dates.length} />
          <p className="text-sm text-slate-300 mt-3">
            {L('Finish a daily quest to move one stop. Seven active days open a new landscape. Days off keep your place.',
              'Atlik dienos užduotį ir pajudėk viena stotele. Po septynių aktyvių dienų atsivers naujas kraštovaizdis. Pertrauka tavo pažangos nepanaikins.')}
          </p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <button type="button" disabled={page === 0} onClick={() => setSelected(page - 1)} aria-label={L('Previous', 'Ankstesnis')}><ChevronLeft size={20} /></button>
            <span className="text-sm font-bold text-center">
              {dates.length ? [...new Set([dates[0], dates[dates.length - 1]])].map(formatShortDate).join(' – ') : place(page)}
            </span>
            <button type="button" disabled={page === chapter} onClick={() => setSelected(page + 1)} aria-label={L('Next', 'Kitas')}><ChevronRight size={20} /></button>
          </div>
          {dates.length === STOPS ? (
            <button type="button" className="journey-pin" aria-pressed={pinned}
              onClick={() => dispatch({ type: 'SET_PREFS', prefs: { journeyWindow: pinned ? undefined : page } })}>
              {pinned ? <Check size={18} /> : <PanelsTopLeft size={18} />}
              {pinned ? L('In your window · Restore default', 'Tavo lange · Grąžinti pradinį vaizdą')
                : L('Use this view in my room', 'Rodyti šį vaizdą mano kambaryje')}
            </button>
          ) : (
            <p className="mt-2 text-center text-sm text-slate-400">
              {L('Finish this chapter to unlock its view for your room.', 'Užbaik šį skyrių ir galėsi matyti šį vaizdą pro savo kambario langą.')}
            </p>
          )}
          {dates.map(date => {
            const log = state.dayLogs[date];
            const count = realDone(log).length;
            return (
              <div key={date} className="journey-day">
                <span>{formatShortDate(date)}</span>
                <span>{Lf(`${count} done`, `Atlikta: ${count}`, '{0} done', [count])}</span>
                <span>{log.xpEarned} XP</span>
              </div>
            );
          })}
          {page === chapter && (
            <p className="mt-4 text-sm font-bold text-center text-amber-200">
              {moved && steps === STOPS
                ? Lf(`Tomorrow: ${place(chapter + 1)}`, `Rytoj: ${place(chapter + 1)}`, 'Tomorrow: {0}', [place(chapter + 1)])
                : moved ? L('Stop reached for today', 'Šiandienos stotelė pasiekta') : L('One quest to the next stop', 'Iki kitos stotelės liko viena užduotis')}
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
