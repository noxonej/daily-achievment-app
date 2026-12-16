import { useEffect, useRef, useState } from 'react';
import { L, Lf } from '../lib/lang';
import { QuestMeta, categoryEdge, questCategory } from './QuestMeta';
import type { Quest } from '../lib/types';
import { InfoDisclosure } from './InfoDisclosure';
import { FloatingReward } from './FloatingReward';
import { useCompletionFx } from '../lib/useCompletionFx';
import { questReward } from '../lib/rewards';
import { Icon } from './Icon';
import { CompleteBurst } from './fx/CompleteBurst';
import { checkNote, noteRule, splitEntries } from '../lib/questRules';
import { questTitle, questDesc, questDetails } from '../lib/contentText';

const LIST_PLACEHOLDERS = ['Something that made you smile', 'Someone who helped you', 'A small win today', 'Something you learned', 'Something you have'];

interface NoteQuestCardProps {
  quest: Quest;
  note: string;
  completed: boolean;
  /** Saves the text. `done` is true for the "Mark done" tap and false for "Undo"; typing leaves it out. */
  onChangeNote: (note: string, done?: boolean) => void;
  periodKey: string;
}

export function NoteQuestCard({ quest, note, completed, onChangeNote, periodKey }: NoteQuestCardProps) {
  const [text, setText] = useState(note);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { justCompleted } = useCompletionFx(completed);
  const { xp, crit } = questReward(periodKey, quest.id, quest.xp);

  useEffect(() => {
    setText(note);
  }, [note]);

  const rule = noteRule(quest);
  const check = checkNote(quest, text);
  const entries = splitEntries(text);

  function setEntry(i: number, value: string) {
    const next = Array.from({ length: rule.kind === 'list' ? rule.count : 1 }, (_, j) => (j === i ? value.replace(/\n/g, ' ') : (entries[j] ?? '')));
    handleChange(next.join('\n').replace(/\n+$/, ''));
  }

  function handleChange(value: string) {
    setText(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onChangeNote(value), 400);
  }

  function handleBlur() {
    if (timerRef.current) clearTimeout(timerRef.current);
    onChangeNote(text);
  }

  // Typing never completes a written quest: you finish it yourself with this button (2026-11-24).
  function markDone(done: boolean) {
    if (timerRef.current) clearTimeout(timerRef.current);
    onChangeNote(text, done);
  }

  return (
    <div
      style={categoryEdge(quest, completed)}
      className={`relative rounded-xl border px-4 py-3.5 transition-colors ${
        completed ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-white/[0.03] border-white/10'
      }`}
    >
      <div className="flex items-center gap-3 mb-2.5">
        <div
          className={`relative shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-lg ${
            completed ? 'bg-emerald-500/20' : 'bg-white/5'
          } ${justCompleted ? 'animate-pop-in' : ''}`}
        >{justCompleted && <CompleteBurst />}
          {completed ? <Icon name="✅" size={20} className="text-emerald-300 animate-check" /> : <Icon name={quest.icon} size={19} style={{ color: questCategory(quest).color }} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className={`font-semibold text-[15px] leading-tight ${completed ? 'text-emerald-300' : 'text-white'}`}>
            {questTitle(quest)}
          </p>
          {quest.description && <p className="text-xs text-slate-400 mt-0.5 truncate">{questDesc(quest)}</p>}
          <QuestMeta quest={quest} />
          {quest.details && (
            <div className="mt-1">
              <InfoDisclosure text={questDetails(quest)!} />
            </div>
          )}
        </div>
        <span className="shrink-0 self-start mt-0.5 text-[13px] font-display font-bold tabular-nums text-amber-300">+{quest.xp} XP</span>
      </div>
      {rule.kind === 'list' ? (
        <div className="space-y-2">
          {Array.from({ length: rule.count }, (_, i) => {
            const ok = check.entryOk?.[i];
            return (
              <div key={i} className="flex items-center gap-2">
                <span
                  className={`shrink-0 w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center transition ${
                    ok ? 'bg-emerald-500 text-white' : 'bg-white/5 text-slate-400 border border-white/10'
                  }`}
                >
                  {ok ? <Icon name="✓" size={12} strokeWidth={3} className="animate-check" /> : i + 1}
                </span>
                <input
                  value={entries[i] ?? ''}
                  onChange={(e) => setEntry(i, e.target.value)}
                  onBlur={handleBlur}
                  placeholder={LIST_PLACEHOLDERS[i % LIST_PLACEHOLDERS.length]}
                  maxLength={140}
                  className="flex-1 min-w-0 rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                />
              </div>
            );
          })}
        </div>
      ) : (
        <textarea
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={handleBlur}
          rows={3}
          placeholder={L('Write here. A few real sentences mark it done.', 'Rašyk čia. Keli tikri sakiniai pažymi užduotį atlikta.')}
          className="w-full rounded-lg bg-black/20 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60 resize-none"
        />
      )}
      <div className="flex items-center gap-2 mt-2">
        <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-300 ${check.done ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${(check.have / check.need) * 100}%` }} />
        </div>
        <span className={`text-[11px] font-semibold tabular-nums ${check.done ? 'text-emerald-300' : 'text-slate-400'}`}>
          {completed ? L('Done', 'Atlikta') : check.done ? L('Ready', 'Paruošta') : rule.kind === 'list' ? `${check.have}/${check.need}` : Lf(`${check.have}/${check.need} words`, `${check.have}/${check.need} žodž.`, '{0}/{1} words', [check.have, check.need])}
        </span>
      </div>
      {!check.done && check.hint && text.trim() && <p className="text-[11px] text-slate-500 mt-1">{check.hint}</p>}
      {check.done && !completed && (
        <button
          type="button"
          // Keep focus (and the phone keyboard) from jumping before the tap lands.
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => markDone(true)}
          className="note-done-btn mt-2.5 w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-[#03140c] font-bold text-sm py-2.5 flex items-center justify-center gap-1.5 transition"
        >
          <Icon name="✓" size={16} strokeWidth={3} />
          {L('Mark done', 'Atlikta')} · +{quest.xp} XP
        </button>
      )}
      {completed && (
        <button type="button" onClick={() => markDone(false)} className="mt-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-300">
          {L('Undo', 'Atšaukti')}
        </button>
      )}
      {justCompleted && (
        <span className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none" aria-hidden="true">
          <span className="complete-sweep" />
        </span>
      )}
      {justCompleted && <FloatingReward xp={xp} crit={crit} />}
    </div>
  );
}
