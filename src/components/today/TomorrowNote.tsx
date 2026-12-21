import { useEffect, useId, useState } from 'react';
import { Check, ChevronDown, Mail, MailOpen, MailPlus, Pencil, Send, Trash2 } from 'lucide-react';
import { formatShortDate, todayKey } from '../../lib/date';
import { L } from '../../lib/lang';
import { NOTE_LIMIT, readTomorrowNote, writeTomorrowNote } from '../../lib/tomorrowNote';
import type { Prefs } from '../../lib/types';
import { useApp } from '../../store/AppContext';
import './tomorrowNote.css';

type Note = NonNullable<Prefs['tomorrowNote']>;

/** The race sheet always has a writer. Today gets a sealed envelope only when the note arrives. */
export function TomorrowNote({ compact = false }: { compact?: boolean }) {
  const { state, dispatch } = useApp();
  const delivery = readTomorrowNote(state.prefs?.tomorrowNote, todayKey());
  const note = delivery?.note;
  const [undo, setUndo] = useState<{ note: Note; label: string } | null>(null);

  function save(tomorrowNote?: Note) {
    dispatch({ type: 'SET_PREFS', prefs: { tomorrowNote } });
  }

  // Restore just this note. A quest completed during the undo window must stay complete.
  useEffect(() => {
    if (!undo) return;
    if (note) {
      setUndo(null);
      return;
    }
    const timer = window.setTimeout(() => setUndo(null), 5000);
    return () => window.clearTimeout(timer);
  }, [undo, note]);

  if (undo && !note) {
    return (
      <div className="tomorrow-note tomorrow-note__receipt" role="status">
        <Check size={18} aria-hidden="true" /> {undo.label}
        <button type="button" onClick={() => save(undo.note)}>{L('Undo', 'Atšaukti')}</button>
      </div>
    );
  }
  if (compact && !delivery?.due) return null;
  return (
    <Envelope
      key={note ? note.day + note.text : 'empty'}
      note={note}
      due={!!delivery?.due}
      save={save}
      clear={label => {
        if (note) setUndo({ note, label });
        save();
      }}
    />
  );
}

function Envelope({ note, due, save, clear }: {
  note?: Note;
  due: boolean;
  save: (note: Note) => void;
  clear: (label: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const title = !note ? L('Leave a note for tomorrow', 'Palik sau žinutę rytojui')
    : due ? L('A note from you', 'Žinutė nuo tavęs') : L('Saved for tomorrow', 'Išsaugota rytojui');
  const Stamp = !note ? MailPlus : open ? MailOpen : Mail;

  function submit() {
    const value = writeTomorrowNote(draft ?? '', todayKey(), note);
    if (!value) return;
    save(value);
    setOpen(false);
    setDraft(null);
  }
  function cancel() {
    setDraft(null);
    if (!note) setOpen(false);
  }

  return (
    <section className={`tomorrow-note${due ? ' is-due' : ''}`}>
      <button type="button" className="tomorrow-note__seal" aria-expanded={open} aria-controls={id}
        onClick={() => {
          setOpen(!open);
          setDraft(!open && !note ? '' : null);
        }}>
        <span className="tomorrow-note__stamp"><Stamp size={19} aria-hidden="true" /></span>
        <span className="flex-1">{title}{note && <time dateTime={note.day}> · {formatShortDate(note.day)}</time>}</span>
        {due && !open ? <span className="tomorrow-note__open">{L('Open', 'Atverti')}</span>
          : <ChevronDown size={17} className={open ? 'rotate-180' : ''} aria-hidden="true" />}
      </button>
      <div id={id} hidden={!open}>
        {open && draft !== null ? (
          <form className="tomorrow-note__body" onSubmit={event => { event.preventDefault(); submit(); }}>
            <label>
              {L('What’s the first step?', 'Nuo ko pradėsi?')}
              <textarea
                autoFocus rows={2} maxLength={NOTE_LIMIT} value={draft}
                placeholder={L('Put my trainers by the door', 'Pasidėti sportbačius prie durų')}
                onChange={event => setDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    cancel();
                  }
                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit();
                }}
              />
            </label>
            <div className="tomorrow-note__actions">
              <span className="text-xs tabular-nums text-slate-400">{draft.length}/{NOTE_LIMIT}</span>
              <button type="button" onClick={cancel}>{L('Cancel', 'Atšaukti')}</button>
              <button type="submit" className="tomorrow-note__primary" disabled={!draft.trim()}>
                <Send size={15} aria-hidden="true" /> {L('Save', 'Išsaugoti')}
              </button>
            </div>
          </form>
        ) : open && note && (
          <div className="tomorrow-note__body">
            <p dir="auto">{note.text}</p>
            <div className="tomorrow-note__actions">
              {due && <button type="button" className="tomorrow-note__primary" onClick={() => clear(L('Done', 'Atlikta'))}>
                <Check size={16} aria-hidden="true" /> {L('Done', 'Atlikta')}
              </button>}
              <button type="button" aria-label={L('Edit', 'Keisti')} onClick={() => setDraft(note.text)}>
                <Pencil size={17} aria-hidden="true" />
              </button>
              <button type="button" aria-label={L('Remove', 'Pašalinti')} onClick={() => clear(L('Removed', 'Pašalinta'))}>
                <Trash2 size={17} aria-hidden="true" />
              </button>
              {due && <button type="button" className="tomorrow-note__postpone" onClick={() => {
                const later = writeTomorrowNote(note.text, todayKey());
                if (later) save(later);
              }}>{L('Move to tomorrow', 'Perkelti į rytojų')}</button>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
