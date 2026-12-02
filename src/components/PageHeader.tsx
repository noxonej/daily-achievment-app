import type { ReactNode } from 'react';
import { InfoTip } from './Guide';
import { Icon } from './Icon';

/**
 * The same title row at the top of every main screen (2026-12-02 navigation pass), so each tab
 * looks like part of one app: small label, big title, an optional ⓘ, and one action on the right.
 * Screens opened from another screen get a Back chip above the title, always in the same spot.
 */
export function PageHeader({
  eyebrow,
  title,
  info,
  back,
  right,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  info?: { title: string; text: string };
  back?: { label: string; onClick: () => void };
  right?: ReactNode;
}) {
  return (
    <div className="page-header">
      {back && (
        <button onClick={back.onClick} className="back-chip">
          <Icon name="⬅" size={14} />
          {back.label}
        </button>
      )}
      <div className="flex items-end justify-between gap-3 min-h-[52px]">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="page-title">
            <span className="truncate">{title}</span>
            {info && <InfoTip title={info.title} text={info.text} />}
          </h1>
        </div>
        {right && <div className="shrink-0 flex items-center gap-2">{right}</div>}
      </div>
    </div>
  );
}

/** A small heading that splits a long screen into parts ("Daily quests", "Rewards", "For you"). */
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="section-label flex items-center justify-between gap-2 px-1 pt-2">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{children}</p>
      {action}
    </div>
  );
}

/** A round icon button for a page header (Settings, etc.). */
export function HeaderIconButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={label} className="header-icon-btn">
      <Icon name={icon} size={18} />
    </button>
  );
}
