import { useMemo, useState } from 'react';
import { Modal } from './Modal';
import { useApp } from '../store/AppContext';
import { questRarity, rarityText } from '../lib/rarity';
import { proofFor } from '../lib/proof';
import { QUEST_LIBRARY, type LibraryQuest } from '../data/questLibrary';
import { DIFFICULTY_COLOR, DIFFICULTY_LABEL } from '../lib/xp';
import type { Frequency } from '../lib/types';
import { Icon } from './Icon';
import { contentText, questTitle, questDesc } from '../lib/contentText';
import { L, Lf } from '../lib/lang';

interface QuestLibraryModalProps {
  open: boolean;
  onClose: () => void;
}

const FILTERS: Array<{ id: Frequency | 'all'; label: string; lt: string }> = [
  { id: 'all', label: 'All', lt: 'Visos' },
  { id: 'daily', label: 'Daily', lt: 'Dienos' },
  { id: 'weekly', label: 'Weekly', lt: 'Savaitės' },
];

export function QuestLibraryModal({ open, onClose }: QuestLibraryModalProps) {
  const { state, dispatch } = useApp();
  const [filter, setFilter] = useState<Frequency | 'all'>('all');
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const categories = useMemo(() => Array.from(new Set(QUEST_LIBRARY.map((q) => q.category))), []);

  const activeTitles = useMemo(
    () => new Set(state.quests.filter((q) => !q.archived).map((q) => (q.twist?.baseTitle ?? q.title).toLowerCase())),
    [state.quests],
  );

  const grouped = useMemo(() => {
    const words = query.trim().toLowerCase();
    const filtered = QUEST_LIBRARY.filter(
      (q) =>
        (filter === 'all' || q.frequency === filter) &&
        (!cat || q.category === cat) &&
        // Search both languages, so a Lithuanian word finds the quest too (2026-12-14 audit).
        (!words || `${q.title} ${q.description} ${q.category} ${questTitle(q)} ${questDesc(q)} ${contentText(q.category)}`.toLowerCase().includes(words)),
    );
    const byCategory = new Map<string, LibraryQuest[]>();
    for (const q of filtered) {
      if (!byCategory.has(q.category)) byCategory.set(q.category, []);
      byCategory.get(q.category)!.push(q);
    }
    return Array.from(byCategory.entries());
  }, [filter, query, cat]);

  return (
    <Modal open={open} onClose={onClose} title={L('Quest Library', 'Užduočių biblioteka')}>
      <p className="text-xs text-slate-400 -mt-1 mb-3">
        {Lf(`${QUEST_LIBRARY.length} quest ideas. Tap one to add it to your list.`, `${QUEST_LIBRARY.length} užduočių idėjų. Bakstelėk, kad pridėtum į sąrašą.`, '{0} quest ideas. Tap one to add it to your list.', [QUEST_LIBRARY.length])}
      </p>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={L('Search, e.g. water, money, read', 'Ieškok, pvz. vanduo, pinigai, skaityti')}
        aria-label={L('Search quests', 'Ieškoti užduočių')}
        className="w-full rounded-xl bg-white/5 border border-white/10 px-3 h-11 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60 mb-3"
      />
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3 -mx-1 px-1" aria-label={L('Categories', 'Kategorijos')}>
        {[null, ...categories].map((c) => (
          <button
            key={c ?? 'all'}
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition ${
              cat === c ? 'bg-amber-600 border-amber-500 text-white' : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            {c ? contentText(c) : L('Every topic', 'Visos temos')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5 mb-4">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              filter === f.id
                ? 'bg-amber-500/20 border border-amber-400 text-amber-200'
                : 'bg-white/5 border border-white/10 text-slate-400 hover:border-white/20'
            }`}
          >
            {L(f.label, f.lt)}
          </button>
        ))}
      </div>

      <div className="space-y-5 max-h-96 overflow-y-auto pr-0.5">
        {grouped.length === 0 && <p className="text-sm text-slate-400 py-4 text-center">{L('No quests match. Try another word, or make your own with + Add.', 'Užduočių nerasta. Pabandyk kitą žodį arba susikurk savo per + Pridėti.')}</p>}
        {grouped.map(([category, items]) => (
          <div key={category}>
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">{contentText(category)}</p>
            <div className="space-y-2">
              {items.map((item) => {
                const added = activeTitles.has(item.title.toLowerCase());
                return (
                  <button
                    key={item.title}
                    onClick={() => {
                      if (added) return;
                      dispatch({
                        type: 'ADD_QUEST',
                        quest: {
                          title: item.title,
                          description: item.description,
                          frequency: item.frequency,
                          difficulty: item.difficulty,
                          icon: item.icon,
                          category: item.category,
                          promptForNote: item.promptForNote,
                          measure: item.measure,
                          noteList: item.noteList,
                          lib: true,
                        },
                      });
                    }}
                    disabled={added}
                    className={`w-full flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      added
                        ? 'border-white/5 bg-white/[0.02] opacity-50'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/20'
                    }`}
                  >
                    <Icon name={item.icon} size={19} className="shrink-0 text-slate-300" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-white truncate">{questTitle(item)}</span>
                      <span className="block text-xs text-slate-400 truncate">{questDesc(item)}</span>
                      <span className="block text-[10.5px] font-semibold text-violet-300/90">
                        ~{rarityText(questRarity(item))} {L('of people do this', 'žmonių tai daro')}{proofFor(item) ? L(' · asks for proof', ' · reikia įrodymo') : ''}
                      </span>
                    </span>
                    <span className="shrink-0 flex flex-col items-end gap-1">
                      <span
                        className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full border ${DIFFICULTY_COLOR[item.difficulty]}`}
                      >
                        {DIFFICULTY_LABEL[item.difficulty]}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500">
                        {added ? L('Added', 'Pridėta') : L('+ Add', '+ Pridėti')}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
