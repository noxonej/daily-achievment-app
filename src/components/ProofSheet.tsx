import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Icon } from './Icon';
import type { Quest } from '../lib/types';
import { PROOF_BONUS, fieldOk, joinAnswers, proofFor } from '../lib/proof';
import { questRarity, rarityText } from '../lib/rarity';
import { L, Lf } from '../lib/lang';
import { questTitle } from '../lib/contentText';

/**
 * Proof before (or right after) a quest counts: questions that match the quest ("What did you
 * read?" + "How many pages?"). Answering gives a small coin bonus and a "Proven" tick. "Just tick
 * it" still completes it, nobody is forced.
 */
export function ProofSheet({
  quest,
  after = false,
  onConfirm,
  onSkip,
  onClose,
}: {
  quest: Quest | null;
  /** The quest is already done (a number quest that hit its target): this only adds the proof. */
  after?: boolean;
  onConfirm: (text: string) => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const [values, setValues] = useState<string[]>([]);
  useEffect(() => setValues([]), [quest?.id]);
  const ask = quest ? proofFor(quest) : null;
  const ok = !!ask && ask.fields.every((f, i) => fieldOk(f, values[i] ?? ''));
  const pct = quest ? questRarity(quest) : 0;

  return (
    <Modal open={!!quest && !!ask} onClose={onClose} title={after ? L('Nice work! Prove it', 'Šaunu! Įrodyk') : L('Prove it', 'Įrodyk')}>
      {quest && ask && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="shrink-0 w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
              <Icon name={quest.icon} size={22} />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-white truncate">{questTitle(quest)}</p>
              <p className="text-xs text-violet-200">
                <Icon name="👥" size={11} className="icon-inline" />
                {pct < 10
                  ? Lf(`Only about ${rarityText(pct)} of people do this. You're one of them.`, `Tai daro tik apie ${rarityText(pct)} žmonių. Tu vienas iš jų.`, 'Only about {0} of people do this. You\'re one of them.', [rarityText(pct)])
                  : Lf(`About ${rarityText(pct)} of people do this.`, `Tai daro apie ${rarityText(pct)} žmonių.`, 'About {0} of people do this.', [rarityText(pct)])}
              </p>
            </div>
          </div>
          {ask.fields.map((f, i) => (
            <label key={f.q} className="block">
              <span className="block font-display text-[17px] font-semibold text-white">{f.q}</span>
              {f.num ? (
                <input
                  autoFocus={i === 0}
                  inputMode="numeric"
                  value={values[i] ?? ''}
                  onChange={(e) => setValues((v) => Object.assign([...v], { [i]: e.target.value.replace(/[^\d.,]/g, '').slice(0, 6) }))}
                  placeholder={f.placeholder}
                  className="mt-2 w-32 rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400/60"
                />
              ) : (
                <textarea
                  autoFocus={i === 0}
                  value={values[i] ?? ''}
                  onChange={(e) => setValues((v) => Object.assign([...v], { [i]: e.target.value }))}
                  rows={f.min > 2 ? 2 : 1}
                  maxLength={240}
                  placeholder={f.placeholder}
                  className="mt-2 w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400/60 resize-none"
                />
              )}
            </label>
          ))}
          <p className="text-[11px] text-slate-500">{L('Writing it down helps you remember twice as much.', 'Užsirašius įsimeni dvigubai daugiau.')}</p>
          <button
            disabled={!ok}
            onClick={() => onConfirm(joinAnswers(ask.fields, values))}
            className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#03140c] font-bold py-3 flex items-center justify-center gap-2"
          >
            <Icon name="✓" size={18} />
            {after ? L('Save proof', 'Išsaugoti') : L('Confirm', 'Patvirtinti')} · +{PROOF_BONUS} {L('coins', 'monetų')}
          </button>
          <button onClick={onSkip} className="w-full text-center text-sm font-semibold text-slate-400 hover:text-white py-1">
            {after ? L('Skip', 'Praleisti') : L('Just tick it (no bonus)', 'Tiesiog pažymėti (be premijos)')}
          </button>
        </div>
      )}
    </Modal>
  );
}
