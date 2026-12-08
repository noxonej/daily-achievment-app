import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNoDoubleTap } from '../lib/noDoubleTap';
import { useBackToClose } from '../lib/backstack';
import { Icon } from './Icon';
import { L } from '../lib/lang';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

const EXIT_MS = 220;

export function Modal({ open, onClose, title, children }: ModalProps) {
  // Stay mounted briefly after closing so the sheet can slide away, showing what it showed while open.
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const last = useRef({ title, children });
  if (open) last.current = { title, children };

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    setClosing(true);
    const t = setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, EXIT_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Phone Back button / Escape closes the sheet (only the top one).
  useBackToClose(open, onClose);
  const noDoubleTap = useNoDoubleTap();

  if (!mounted) return null;
  const shown = open ? { title, children } : last.current;
  return (
    <div data-overlay className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 ${closing ? 'pointer-events-none' : ''}`}>
      <div className={`absolute inset-0 bg-black/70 ${closing ? 'backdrop-out' : 'backdrop-in'}`} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={shown.title}
        onClickCapture={noDoubleTap}
        className={`relative w-full sm:max-w-md bg-surface border border-white/10 rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[90vh] max-h-[90dvh] overflow-y-auto overscroll-contain ${
          closing ? 'sheet-out' : 'sheet-in'
        }`}
      >
        <div className="sm:hidden flex justify-center pt-2">
          <span className="w-10 h-1 rounded-full bg-white/15" />
        </div>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 pl-5 pr-3 py-2.5 border-b border-white/10 bg-surface">
          <h2 className="font-display text-lg font-bold tracking-wide text-white">{shown.title}</h2>
          <button
            onClick={onClose}
            className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
            aria-label={L('Close', 'Uždaryti')}
          >
            <Icon name="✕" size={18} />
          </button>
        </div>
        {/* The iPhone home bar sits over the bottom edge: keep the last button clear of it. */}
        <div className={`p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 ${closing ? '' : 'sheet-body-in'}`}>{shown.children}</div>
      </div>
    </div>
  );
}
