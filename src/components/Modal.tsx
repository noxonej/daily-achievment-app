import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { useNoDoubleTap } from '../lib/noDoubleTap';
import { useBackToClose } from '../lib/backstack';
import { Icon } from './Icon';
import { L } from '../lib/lang';
import './modal.css';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

function cycleFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  const panel = event.currentTarget;
  if ((event.target as Element).closest('[role="dialog"]') !== panel) return;
  const stops = Array.from(panel.querySelectorAll<HTMLElement>('button, a[href], input, textarea, select, [tabindex]'))
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') && el.getClientRects().length);
  const first = stops[0] ?? panel;
  const last = stops[stops.length - 1] ?? panel;
  if (event.target === panel || event.target === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

export function Modal({ open, onClose, title, children }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const drag = useRef<{ id: number; y: number; time: number } | null>(null);
  const [mounted, setMounted] = useState(false);
  const last = useRef<Pick<ModalProps, 'title' | 'children'> | null>(null);

  // Capture the opener before a child with autoFocus mounts.
  useLayoutEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    setMounted(true);
  }, [open]);

  useLayoutEffect(() => {
    if (open) last.current = { title, children };
    else if (!mounted) last.current = null;
  });

  useLayoutEffect(() => {
    if (!mounted) return;
    if (open) {
      const dialog = panel.current;
      const previous = opener.current;
      if (dialog && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });
      return () => {
        drag.current = null;
        // A follow-up action may already have focused a quest or a new dialog.
        if (previous instanceof HTMLElement && previous.isConnected &&
          (document.activeElement === document.body || dialog?.contains(document.activeElement))) {
          previous.focus({ preventScroll: true });
        }
      };
    }
    const reduced = document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return setMounted(false);
    const timer = setTimeout(() => setMounted(false), 180);
    return () => clearTimeout(timer);
  }, [open, mounted]);

  useBackToClose(open, onClose);
  const noDoubleTap = useNoDoubleTap();

  // Only the header tracks a pull. Forms, maps and lists keep native scrolling.
  function startPull(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest('button') ||
      matchMedia('(min-width: 640px)').matches) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, y: event.clientY, time: event.timeStamp };
  }

  function pull(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    const dialog = panel.current;
    if (!start || start.id !== event.pointerId || !dialog) return;
    dialog.dataset.pulling = '';
    dialog.style.setProperty('--pull', Math.max(0, event.clientY - start.y) + 'px');
  }

  function finishPull(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    const dialog = panel.current;
    if (!start || start.id !== event.pointerId || !dialog) return;
    drag.current = null;
    delete dialog.dataset.pulling;
    dialog.style.removeProperty('--pull');
    const distance = event.clientY - start.y;
    const flick = distance > 36 && distance > (event.timeStamp - start.time) * 0.65;
    if (event.type === 'pointerup' && (flick || distance > Math.min(110, dialog.clientHeight * 0.25))) onClose();
  }

  if (!mounted) return null;
  const shown = open ? { title, children } : last.current;
  if (!shown) return null;
  return (
    <div data-overlay className="sq-modal" inert={!open}>
      <div className="sq-modal__shade" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={shown.title}
        tabIndex={-1}
        onKeyDown={cycleFocus}
        onClickCapture={noDoubleTap}
        className="sq-modal__panel"
      >
        <div
          className="sq-modal__header"
          onPointerDown={startPull}
          onPointerMove={pull}
          onPointerUp={finishPull}
          onPointerCancel={finishPull}
          onLostPointerCapture={finishPull}
        >
          <h2 className="font-display">{shown.title}</h2>
          <button type="button" onClick={onClose} className="sq-modal__close" aria-label={L('Close', 'Uždaryti')}>
            <Icon name="✕" size={18} />
          </button>
        </div>
        <div className="sq-modal__body">{shown.children}</div>
      </div>
    </div>
  );
}
