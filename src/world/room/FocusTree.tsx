import { memo } from 'react';
import { Timer } from 'lucide-react';
import { focusTimer } from '../../lib/focusTimer';
import { L, Lf } from '../../lib/lang';
import type { Win } from './decor';
import type { Growth } from './growth';
import './focusTree.css';

function Crown({ x, y, bloom, fruit }: { x: number; y: number; bloom?: boolean; fruit?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="#12363a" d="M2 0h5v1h2v1h1v3H8v1H2V5H0V2h2Z" />
      <path fill="#287c5b" d="M2 1h5v1h2v2H7v1H3V4H1V2h1Z" />
      <path fill="#64be6c" d="M3 0h4v2H4v1H1V2h1V1h1Zm3 3h2v1H6Z" />
      <path fill="#bee978" d="M3 0h2v1H3zM1 2h2v1H1z" />
      {bloom && <path fill="#ffb5a8" d="M6 0h2v1h1v1H6zM2 3h2v1H2z" />}
      {fruit && <path fill="#ffbe47" d="M6 3h2v2H6zM2 1h1v2H2z" />}
    </g>
  );
}

function Tree({ tree }: { tree: Growth }) {
  const { stage, watered } = tree;
  return (
    <svg viewBox="0 0 24 24" className="focus-sapling" shapeRendering="crispEdges" aria-hidden="true">
      <g key={stage} className="focus-crown">
        {stage < 2 ? (
          <>
            <path fill="#18493d" d="M11 18v-5H8v-1H6V9h4v1h2v2h1v-2h1V9h4v3h-2v1h-3v5Z" />
            <path fill="#a8d758" d="M7 9h3v1h1v1H8v-1H7ZM14 10h3v1h-3Z" />
            {stage === 1 && <>
              <path fill="#1d694d" d="M11 11V7H9V5h4v5h1v1Z" />
              <path fill="#a2d459" d="M10 5h3v2h-3Z" />
              <Crown x={12} y={7} />
            </>}
          </>
        ) : (
          <>
            <path fill="#482c2b" d="M9 18v-2h2v-3H9v-2H6V9h4v2h3V8h2V5h2v5h-2v3h2v-2h2v4h-5v2h1v1Z" />
            <path fill="#b6743d" d="M10 17v-1h2v-4h1v5Zm4-8h1v2h-1Z" />
            <Crown x={1} y={6} bloom={stage>=4} />
            <Crown x={13} y={8} fruit={stage===5} />
            {stage>=3 && <Crown x={9} y={1} bloom={stage>=4} fruit={stage===5} />}
          </>
        )}
        {watered && <path className="focus-glint" fill="#ffef8a" d="M4 1h1v1h1v1H5v1H4V3H3V2h1Zm16 3h1v1h1v1h-1v1h-1V6h-1V5h1Z" />}
      </g>
      <path fill="#422b33" d="M4 17h16v3h-2v3H6v-3H4Z" />
      <path fill="#cd6241" d="M5 18h14v1H5Zm2 2h10v2H7Z" />
      <path fill="#ffb46f" d="M5 18h8v1H5Zm3 2h2v2H8Z" />
    </svg>
  );
}

function treeName() {
  return L('Focus tree', 'Susikaupimo medis');
}

function openSession(tree: Growth) {
  // A paused or active timer keeps its duration and its linked task.
  if (!tree.watered) focusTimer.setDuration(5);
  focusTimer.open();
}

export const WindowTree = memo(function WindowTree({ tree, win }: { tree: Growth; win: Win }) {
  return (
    <button className="room-focus-tree" type="button" aria-label={treeName() + ' · ' + L('Focus', 'Susikaupimas')}
      style={{ left: `${100 * (win.x + win.w*.26) / 1200}%`, top: `${100 * (win.y + win.h + 5) / 560}%` }}
      onClick={() => openSession(tree)}>
      <Tree tree={tree} />
    </button>
  );
});

export function TreeProgress({ tree }: { tree: Growth }) {
  const { days, next, watered } = tree;
  const count = next ? Lf(`${days}/${next} days`, `${days}/${next} d.`, '{0}/{1} days', [days,next])
    : Lf(`${days} focus days`, `Susikaupimo dienos: ${days}`, '{0} focus days', [days]);
  return (
    <button type="button" onClick={() => openSession(tree)} className="focus-growth">
      <Tree tree={tree} />
      <span className="growth-info">
        <span><b>{treeName()}</b> <span className="growth-days">{count}</span></span>
        <span>{watered ? L('Watered today. Each focus day counts.', 'Šiandien palaistytas. Kiekviena susikaupimo diena svarbi.')
          : L('Focus for 5 minutes to water your tree.', 'Susikaupk 5 minutėms ir palaistyk medį.')}</span>
      </span>
      <span className="growth-action"><Timer size={16} aria-hidden="true" /><span>{L('Focus', 'Susikaupimas')}</span></span>
    </button>
  );
}
