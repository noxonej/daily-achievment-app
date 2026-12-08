import { useState } from 'react';
import { useApp } from '../../store/AppContext';
import { todayKey } from '../../lib/date';
import { nowDate } from '../../lib/clock';
import { L } from '../../lib/lang';
import { rewardTiles, type TileId } from '../../lib/rewardTiles';
import { Icon } from '../Icon';
import { CheckInCard } from './CheckInCard';
import { BoxOpening, DailyBoxCard } from '../DailyBox';
import { createPortal } from 'react-dom';
import { EventCard } from '../event/EventCard';
import { WeeklyStrip } from './WeeklyStrip';
import type { ViewId } from '../NavTabs';

/**
 * The four reward cards as one compact 2×2 grid (master plan task 3). Tap a tile to open its full
 * card right under the grid (one at a time). A tile with something to collect shows "Ready".
 */
export function RewardTiles({ onNavigate }: { onNavigate: (v: ViewId) => void }) {
  const { state } = useApp();
  const tiles = rewardTiles(state, todayKey(), nowDate());
  const [open, setOpen] = useState<TileId | null>(null);
  // A ready box opens in one tap, straight from its tile (2026-12-08).
  const [boxOpen, setBoxOpen] = useState(false);
  const shown = tiles.some((t) => t.id === open) ? open : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            onClick={() => (tile.id === 'box' && tile.ready ? setBoxOpen(true) : setOpen(shown === tile.id ? null : tile.id))}
            aria-expanded={shown === tile.id}
            className={`reward-tile ${tile.ready ? 'is-ready' : ''} ${shown === tile.id ? 'is-open' : ''}`}
          >
            <span className="reward-tile-icon" aria-hidden="true">
              <Icon name={tile.icon} size={18} />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-[13px] font-semibold text-white">{tile.title}</span>
              <span className="block truncate text-[12px] text-slate-400">{tile.status}</span>
            </span>
            {tile.ready && <span className="reward-tile-badge">{L('Ready', 'Paruošta')}</span>}
          </button>
        ))}
      </div>
      {shown && (
        <div className="fade-up" key={shown}>
          {shown === 'checkin' && <CheckInCard />}
          {shown === 'box' && <DailyBoxCard />}
          {shown === 'event' && <EventCard onNavigate={onNavigate} />}
          {shown === 'weekly' && <WeeklyStrip onNavigate={onNavigate} />}
        </div>
      )}
      {boxOpen && createPortal(<BoxOpening onClose={() => setBoxOpen(false)} />, document.body)}
    </div>
  );
}
