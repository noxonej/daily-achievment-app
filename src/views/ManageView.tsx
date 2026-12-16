import { L, Lp, Lf } from '../lib/lang';
import { GoogleCard } from '../components/GoogleConnect';
import { exportBackupFile } from '../lib/backupFile';
import { BackupStatus } from '../components/BackupStatus';
import { Switch } from '../components/Switch';
import { ScrollLockGuide } from '../components/today/ScrollLockCard';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { QuestFormModal } from '../components/QuestFormModal';
import { QuestLibraryModal } from '../components/QuestLibraryModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { AppState, Frequency, Quest } from '../lib/types';
import { listSnapshots, readSnapshot, type Snapshot } from '../lib/safeStorage';
import { formatDisplayDate } from '../lib/date';
import { DIFFICULTY_COLOR, DIFFICULTY_LABEL } from '../lib/xp';
import { Icon } from '../components/Icon';
import { questTitle } from '../lib/contentText';

/** Quest lists (part="quests") or backups and sync (part="data"), shown inside Settings. */
export function ManageView({ part }: { part: 'quests' | 'data' }) {
  const { state, dispatch, undoable } = useApp();
  const [formOpen, setFormOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [editing, setEditing] = useState<Quest | null>(null);
  const [formFrequency, setFormFrequency] = useState<Frequency>('daily');
  const [deleteTarget, setDeleteTarget] = useState<Quest | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const daily = state.quests.filter((q) => q.frequency === 'daily' && !q.wildcardDate);
  const weekly = state.quests.filter((q) => q.frequency === 'weekly' && !q.wildcardWeekKey);

  function openAdd(freq: Frequency) {
    setEditing(null);
    setFormFrequency(freq);
    setFormOpen(true);
  }
  function openEdit(q: Quest) {
    setEditing(q);
    setFormFrequency(q.frequency);
    setFormOpen(true);
  }

  function handleExport() {
    exportBackupFile(state);
  }

  function handleImportFile(file: File) {
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.quests) || !Array.isArray(parsed.goals)) {
          throw new Error(L('This file does not look like a valid backup.', 'Šis failas neatrodo kaip tinkama atsarginė kopija.'));
        }
        dispatch({ type: 'IMPORT_STATE', state: parsed });
      } catch (e) {
        setImportError(e instanceof Error ? e.message : L('Could not read that file.', 'Nepavyko perskaityti šio failo.'));
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-6">
      {part === 'quests' && (
      <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-400">{L('Add, edit or pause the quests you do every day and week.', 'Pridėk, keisk arba pristabdyk kasdienes ir savaitės užduotis.')}</p>
        <button
          onClick={() => setLibraryOpen(true)}
          className="shrink-0 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold text-sm px-3.5 py-2 transition"
        >
          <Icon name="📚" size="1.15em" className="icon-inline" />{L('Library', 'Biblioteka')}
        </button>
      </div>

      <QuestSection
        title={L('Daily Quests', 'Dienos užduotys')}
        quests={daily}
        onAdd={() => openAdd('daily')}
        onEdit={openEdit}
        onArchiveToggle={(q) => dispatch({ type: 'TOGGLE_ARCHIVE_QUEST', questId: q.id })}
        onDelete={(q) => setDeleteTarget(q)}
      />

      <QuestSection
        title={L('Weekly Quests', 'Savaitės užduotys')}
        quests={weekly}
        onAdd={() => openAdd('weekly')}
        onEdit={openEdit}
        onArchiveToggle={(q) => dispatch({ type: 'TOGGLE_ARCHIVE_QUEST', questId: q.id })}
        onDelete={(q) => setDeleteTarget(q)}
      />

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white"><Icon name="🎲" size="1.15em" className="icon-inline text-rose-300" />{L('Daily Discover quest', 'Dienos atradimo užduotis')}</p>
            <p className="text-xs text-slate-400 mt-0.5">
              {L(
                'One bonus quest a day to learn or try something new. It doesn’t count toward your streak. Daily challenges stay on either way.',
                'Viena papildoma užduotis per dieną, kad išmoktum ar išbandytum kažką naujo. Serijai neturi įtakos. Dienos iššūkiai lieka bet kuriuo atveju.',
              )}
            </p>
          </div>
          <Switch on={!!state.wildcardEnabled} onChange={() => dispatch({ type: 'SET_WILDCARD_ENABLED', enabled: !state.wildcardEnabled })} label={L('Daily Discover quest', 'Dienos atradimo užduotis')} />
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white"><Icon name="🔀" size="1.15em" className="icon-inline text-sky-300" />{L('Daily twists', 'Dienos staigmenos')}</p>
            <p className="text-xs text-slate-400 mt-0.5">
              {L('Some days a quest changes a little: 2.5 L of water instead of 2 L, or meditate 5 minutes, or twice for 5. Same XP.', 'Kai kuriomis dienomis užduotis šiek tiek pasikeičia: 2,5 l vandens vietoj 2 l arba meditacija 5 minutes, arba du kartus po 5. XP tiek pat.')}
            </p>
          </div>
          <Switch on={state.prefs?.dailyTwists !== false} onChange={() => dispatch({ type: 'SET_PREFS', prefs: { dailyTwists: state.prefs?.dailyTwists === false } })} label={L('Daily twists', 'Dienos staigmenos')} />
        </div>
      </div>

      <ScrollLockSetting />

      </>
      )}

      {part === 'data' && (
      <>

      <GoogleCard />

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
        <p className="text-sm font-semibold text-white">{L('Your Data', 'Tavo duomenys')}</p>
        <p className="text-xs text-slate-400 -mt-2">
          {L('Saved on this phone. Once you continue with Google, it\'s also backed up by itself: an encrypted copy in Squzo\'s cloud, plus a copy in your own Google Drive. Nothing to press.', 'Išsaugota šiame telefone. Kai prisijungi su Google, atsarginė kopija daroma savaime: užšifruota kopija Squzo debesyje ir kopija tavo Google Drive. Nieko spausti nereikia.')}
        </p>
        <BackupStatus />
        <AutoBackups />

        <button
          onClick={() => setConfirmReset(true)}
          className="w-full rounded-xl bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 text-red-300 font-semibold text-sm py-2.5 transition mt-2"
        >
          {L('Reset All Progress', 'Ištrinti visą progresą')}
        </button>
      </div>

      <details className="group rounded-2xl border border-white/10 bg-white/[0.03] [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex items-center justify-between gap-3 cursor-pointer px-4 py-3.5">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-white">{L('Advanced', 'Išplėstiniai')}</span>
            <span className="block text-xs text-slate-400 mt-0.5">{L('Backup files. Most people never need these.', 'Atsarginių kopijų failai. Daugumai jų niekada neprireikia.')}</span>
          </span>
          <Icon name="›" size={18} className="shrink-0 text-slate-500 transition-transform group-open:rotate-90" />
        </summary>
        <div className="px-2 pb-2 space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2.5">
            <p className="text-sm font-semibold text-white">{L('Backup file', 'Atsarginės kopijos failas')}</p>
            <p className="text-xs text-slate-400 -mt-1">{L('Save your progress as a file, or load one, for example to move it somewhere else.', 'Išsaugok progresą faile arba įkelk jį, pavyzdžiui, norėdamas perkelti kitur.')}</p>
        <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                onClick={handleExport}
                className="flex-1 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold text-sm py-2.5 transition"
              >
                <Icon name="⬇" size="1.15em" className="icon-inline" />{L('Export Backup', 'Eksportuoti kopiją')}
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold text-sm py-2.5 transition"
              >
                <Icon name="⬆" size="1.15em" className="icon-inline" />{L('Import Backup', 'Importuoti kopiją')}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImportFile(file);
                  e.target.value = '';
                }}
              />
            </div>
            {importError && <p className="text-xs text-red-400">{importError}</p>}
          </div>
        </div>
      </details>
      </>
      )}

      <QuestFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initial={editing ?? undefined}
        defaultFrequency={formFrequency}
        onSubmit={(data) => {
          if (editing) {
            dispatch({ type: 'UPDATE_QUEST', questId: editing.id, updates: data });
          } else {
            dispatch({ type: 'ADD_QUEST', quest: data });
          }
        }}
      />

      <QuestLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} />

      <ConfirmDialog
        open={!!deleteTarget}
        title={L('Delete Quest', 'Ištrinti užduotį')}
        message={Lf(`Delete "${deleteTarget ? questTitle(deleteTarget) : ''}"? Its history stays in your stats, but you won't be able to complete it again.`, `Ištrinti „${deleteTarget ? questTitle(deleteTarget) : ''}“? Jos istorija liks statistikoje, bet atlikti jos nebegalėsi.`, 'Delete "{0}"? Its history stays in your stats, but you won\'t be able to complete it again.', [deleteTarget ? questTitle(deleteTarget) : ''])}
        confirmLabel={L('Delete', 'Ištrinti')}
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) undoable({ type: 'DELETE_QUEST', questId: deleteTarget.id }, Lf(`${questTitle(deleteTarget)} deleted`, `${questTitle(deleteTarget)} ištrinta`, '{0} deleted', [questTitle(deleteTarget)]));
          setDeleteTarget(null);
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        title={L('Reset All Progress', 'Ištrinti visą progresą')}
        message={L("This wipes every quest, goal, streak, and achievement and starts fresh. This can't be undone unless you have a backup.", 'Bus ištrintos visos užduotys, tikslai, serijos ir pasiekimai, ir pradėsi iš naujo. Be atsarginės kopijos to atšaukti negalima.')}
        confirmLabel={L('Reset Everything', 'Ištrinti viską')}
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          dispatch({ type: 'RESET_ALL' });
          setConfirmReset(false);
        }}
      />
    </div>
  );
}

function QuestSection({
  title,
  quests,
  onAdd,
  onEdit,
  onArchiveToggle,
  onDelete,
}: {
  title: string;
  quests: Quest[];
  onAdd: () => void;
  onEdit: (q: Quest) => void;
  onArchiveToggle: (q: Quest) => void;
  onDelete: (q: Quest) => void;
}) {
  const activeQuests = quests.filter((q) => !q.archived);
  const archivedQuests = quests.filter((q) => q.archived);

  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <p className="text-sm font-bold text-white">{title}</p>
        <button
          onClick={onAdd}
          className="rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold px-3 py-1.5 transition"
        >
          {L('+ Add', '+ Pridėti')}
        </button>
      </div>
      <div className="space-y-2">
        {activeQuests.map((q) => (
          <QuestRow key={q.id} quest={q} onEdit={() => onEdit(q)} onArchiveToggle={() => onArchiveToggle(q)} onDelete={() => onDelete(q)} />
        ))}
        {activeQuests.length === 0 && (
          <p className="text-xs text-slate-500 py-2">{L('No active quests here yet.', 'Čia dar nėra aktyvių užduočių.')}</p>
        )}
      </div>
      {archivedQuests.length > 0 && (
        <details className="mt-2">
          <summary className="text-xs text-slate-500 cursor-pointer select-none">
            {archivedQuests.length} {L('archived', 'archyve')}
          </summary>
          <div className="space-y-2 mt-2">
            {archivedQuests.map((q) => (
              <QuestRow key={q.id} quest={q} onEdit={() => onEdit(q)} onArchiveToggle={() => onArchiveToggle(q)} onDelete={() => onDelete(q)} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function QuestRow({
  quest,
  onEdit,
  onArchiveToggle,
  onDelete,
}: {
  quest: Quest;
  onEdit: () => void;
  onArchiveToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 ${
        quest.archived ? 'border-white/5 bg-white/[0.01] opacity-60' : 'border-white/10 bg-white/[0.03]'
      }`}
    >
      <Icon name={quest.icon} size={19} className="shrink-0 text-slate-300" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white truncate">{questTitle(quest)}</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full border ${DIFFICULTY_COLOR[quest.difficulty]}`}>
            {DIFFICULTY_LABEL[quest.difficulty]}
          </span>
          <span className="text-[10px] text-slate-500">{quest.category}</span>
        </div>
      </div>
      <div className="shrink-0 flex items-center gap-1">
        <button onClick={onEdit} className="text-slate-500 hover:text-white text-sm p-1.5" aria-label={L('Edit', 'Redaguoti')}>
          <Icon name="✎" size={15} />
        </button>
        <button
          onClick={onArchiveToggle}
          className="text-slate-500 hover:text-white text-sm p-1.5"
          aria-label={quest.archived ? L('Unarchive', 'Grąžinti iš archyvo') : L('Archive', 'Archyvuoti')}
        >
          {quest.archived ? <Icon name="🔄" size={15} /> : <Icon name="📦" size={15} />}
        </button>
        {quest.custom && (
          <button onClick={onDelete} className="text-slate-500 hover:text-red-400 text-sm p-1.5" aria-label={L('Delete', 'Ištrinti')}>
            <Icon name="✕" size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

/** The automatic daily copies kept on this device: restore one if something went wrong today. */
function AutoBackups() {
  const { storageKey, undoable } = useApp();
  const [list, setList] = useState<Snapshot[]>([]);
  useEffect(() => {
    let live = true;
    void listSnapshots(storageKey).then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, [storageKey]);
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!list.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
      <p className="text-sm font-semibold text-white">{L('Automatic backups', 'Automatinės kopijos')}</p>
      <p className="text-xs text-slate-400 mt-0.5">{Lf(`A copy is kept each day for the last ${list.length} ${list.length === 1 ? 'day' : 'days'}, on this phone only.`, `Kasdien saugoma kopija, paskutinių ${list.length} ${Lp(list.length, ['day', 'days'], ['dienos', 'dienų', 'dienų'])}, tik šiame telefone.`, 'A copy is kept each day for the last {0} {0|day|days}, on this phone only.', [list.length])}</p>
      <ul className="mt-2 space-y-1.5">
        {list.map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-2 text-sm">
            <span className="text-slate-300">
              {formatDisplayDate(s.date)} <span className="text-slate-500 text-xs">· {L('start of day', 'dienos pradžia')} · {Math.max(1, Math.round(s.bytes / 1024))} KB</span>
            </span>
            {confirm === s.key ? (
              <button
                onClick={async () => {
                  const data = await readSnapshot(s.key);
                  if (data && typeof data === 'object' && Array.isArray((data as { quests?: unknown }).quests)) {
                    undoable({ type: 'IMPORT_STATE', state: data as AppState }, `Restored ${formatDisplayDate(s.date)}`);
                  }
                  setConfirm(null);
                }}
                className="shrink-0 rounded-lg bg-amber-600 text-white text-xs font-bold px-3 py-1.5"
              >
                {L('Yes, restore', 'Taip, atkurti')}
              </button>
            ) : (
              <button onClick={() => setConfirm(s.key)} className="shrink-0 rounded-lg border border-white/10 text-slate-200 text-xs font-semibold px-3 py-1.5">
                {L('Restore', 'Atkurti')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ScrollLockSetting() {
  const { state, dispatch } = useApp();
  const n = state.prefs?.scrollLock ?? 0;
  const [guide, setGuide] = useState(false);
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white"><Icon name="🔒" size="1.15em" className="icon-inline text-rose-300" />{L('Scroll lock', 'Slinkimo užraktas')}</p>
          <p className="text-xs text-slate-400 mt-0.5">{L('TikTok, Instagram and YouTube only after your quests. Today shows when you’ve earned them.', 'TikTok, Instagram ir YouTube tik po užduočių. Šiandien skiltis parodys, kada juos užsidirbai.')}</p>
        </div>
        <Switch on={n > 0} onChange={() => dispatch({ type: 'SET_PREFS', prefs: { scrollLock: n ? 0 : 3 } })} label={L('Scroll lock', 'Slinkimo užraktas')} />
      </div>
      {n > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">{L('Quests first:', 'Pirma užduotys:')}</span>
          {[2, 3, 4, 5].map((k) => (
            <button
              key={k}
              onClick={() => dispatch({ type: 'SET_PREFS', prefs: { scrollLock: k } })}
              className={`w-9 h-9 rounded-lg text-sm font-bold tabular-nums ${k === n ? 'bg-amber-600 text-white' : 'bg-white/5 border border-white/10 text-slate-300'}`}
            >
              {k}
            </button>
          ))}
          <button onClick={() => setGuide(true)} className="ml-auto text-xs font-semibold text-slate-300 underline underline-offset-2">
            {L('Set up on my phone', 'Nustatyti telefone')}
          </button>
        </div>
      )}
      <ScrollLockGuide open={guide} onClose={() => setGuide(false)} />
    </div>
  );
}
