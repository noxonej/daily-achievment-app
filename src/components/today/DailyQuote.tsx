import { useEffect, useState } from 'react';
import { useApp } from '../../store/AppContext';
import { fullPrefs } from '../../lib/prefs';
import { L, Lf } from '../../lib/lang';
import { todayKey } from '../../lib/date';
import { loadQuotes, poolFor, quoteAfterSkips, readQuoteDay, writeQuoteDay, type Quote, type QuoteDay } from '../../lib/quotes';
import { Modal } from '../Modal';
import { Icon } from '../Icon';

/**
 * Today's quote as one quiet line under the greeting (master plan task 2, 2026-12-03). Replaces the
 * "Daily boost" card that sat in More. The line always takes its height, even while the quotes are
 * still downloading, so nothing below it jumps. Tap it for the full quote, its author, Skip, Share
 * and Hide. Skips and "hide for today" are remembered on this phone until tomorrow;
 * "Turn off daily quotes" is the same switch as Settings (prefs.daily = 'off').
 */
export function DailyQuote() {
  const { state, dispatch } = useApp();
  const kind = fullPrefs(state.prefs).daily;
  const day = todayKey();
  const [all, setAll] = useState<Awaited<ReturnType<typeof loadQuotes>> | null>(null);
  const [mine, setMine] = useState<QuoteDay>(() => readQuoteDay(day));
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (kind === 'off') return;
    let alive = true;
    loadQuotes().then((q) => alive && setAll(q)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [kind]);

  // A new day: start again with that day's quote.
  const today = mine.day === day ? mine : readQuoteDay(day);

  function save(next: QuoteDay) {
    writeQuoteDay(next);
    setMine(next);
  }

  if (kind === 'off' || today.hidden) return null;
  const q: Quote | null = all ? quoteAfterSkips(poolFor(all, kind), day, today.skips) : null;

  async function share() {
    if (!q) return;
    const text = `“${q.text}” — ${q.by}`;
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // cancelled, or no clipboard: nothing to do
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => q && setOpen(true)}
        disabled={!q}
        className="quote-line mx-auto mt-1 mb-2 flex min-h-11 max-w-full items-center justify-center px-6 py-1 text-center text-[13px] leading-snug italic text-slate-300 opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100"
        aria-label={q ? Lf(`Today's quote: ${q.text}. Tap for more.`, `Šiandienos citata: ${q.text}. Paliesk, kad pamatytum daugiau.`, 'Today\'s quote: {0}. Tap for more.', [q.text]) : L("Loading today's quote", 'Kraunama šiandienos citata')}
      >
        {/* Wraps to 3 lines (one 20 px line cut ~65% of quotes) and reads at a real contrast. */}
        <span className="line-clamp-3 whitespace-normal">{q ? `“${q.text}”` : ' '}</span>
      </button>

      <Modal open={open && !!q} onClose={() => setOpen(false)} title={L("Today's quote", 'Šiandienos citata')}>
        {q && (
          <figure key={today.skips} className="fade-up">
            <blockquote className="font-display text-[19px] leading-snug font-semibold text-white">“{q.text}”</blockquote>
            <figcaption className="mt-2 text-sm text-slate-400">— {q.by}</figcaption>
          </figure>
        )}
        <div className="mt-5 grid grid-cols-3 gap-2">
          <button onClick={() => save({ ...today, skips: today.skips + 1 })} className="quote-btn">
            <Icon name="⏭" size={15} />
            {L('Skip', 'Kita')}
          </button>
          <button onClick={share} className="quote-btn">
            <Icon name={copied ? '✓' : '📤'} size={15} />
            {copied ? L('Copied', 'Nukopijuota') : L('Share', 'Dalintis')}
          </button>
          <button
            onClick={() => {
              save({ ...today, hidden: true });
              setOpen(false);
            }}
            className="quote-btn"
          >
            <Icon name="🙈" size={15} />
            {L('Hide', 'Slėpti')}
          </button>
        </div>
        <p className="mt-3 text-center text-[12px] text-slate-500">
          {L('Hide keeps it away until tomorrow.', 'Slėpti: nerodys iki rytojaus.')}{' '}
          <button
            onClick={() => {
              dispatch({ type: 'SET_PREFS', prefs: { daily: 'off' } });
              setOpen(false);
            }}
            className="font-semibold text-slate-400 underline underline-offset-2 hover:text-white"
          >
            {L('Turn off daily quotes', 'Išjungti dienos citatas')}
          </button>
        </p>
      </Modal>
    </>
  );
}
