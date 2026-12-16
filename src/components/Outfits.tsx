import { useState } from 'react';
import { L, Lf } from '../lib/lang';
import { useApp } from '../store/AppContext';
import { ownership } from '../store/reducer';
import type { Character, SavedOutfit } from '../lib/types';
import { MAX_NAME, MAX_OUTFITS, isWearing, missingPieces, newOutfitId, outfitsOf } from '../lib/outfits';
import { Avatar } from './Avatar';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';
import { Icon } from './Icon';

/**
 * Saved outfits (master plan task 8): a gallery of looks you've saved, each one tap to wear.
 * Outfits only point at items you own, so nothing here buys, removes or copies an item.
 */

type NameDialog = { mode: 'save' | 'rename' | 'duplicate'; id: string; from?: string; name: string } | null;

export function OutfitsBar({ hidden }: { hidden?: boolean }) {
  const { state } = useApp();
  const list = outfitsOf(state);
  const [gallery, setGallery] = useState(false);
  const [naming, setNaming] = useState<NameDialog>(null);
  const full = list.length >= MAX_OUTFITS;
  const wearing = list.find((o) => isWearing(state.character, o));
  return (
    <>
      <div className={`outfit-row mt-3 flex items-center justify-center gap-2 ${hidden ? 'is-hidden' : ''}`}>
        <button type="button" onClick={() => setGallery(true)} className="outfit-pill flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold">
          <Icon name="👕" size={14} />
          <span className="truncate max-w-[130px]">{wearing ? wearing.name : L('Outfits', 'Aprangos')}</span>
          {!wearing && list.length > 0 && <span className="num-px text-[13px] opacity-70">{list.length}</span>}
        </button>
        <button
          type="button"
          disabled={full}
          onClick={() => setNaming({ mode: 'save', id: newOutfitId(), name: Lf(`Outfit ${list.length + 1}`, `Apranga ${list.length + 1}`, 'Outfit {0}', [list.length + 1]) })}
          className="outfit-pill is-main flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-bold disabled:opacity-50"
        >
          <Icon name="＋" size={14} />
          {L('Save outfit', 'Išsaugoti aprangą')}
        </button>
      </div>
      <OutfitGallery open={gallery} onClose={() => setGallery(false)} onName={setNaming} />
      <NameOutfit dialog={naming} onClose={() => setNaming(null)} />
    </>
  );
}

function OutfitGallery({ open, onClose, onName }: { open: boolean; onClose: () => void; onName: (d: NameDialog) => void }) {
  const { state, stats, dispatch } = useApp();
  const list = outfitsOf(state);
  const ctx = ownership(state, stats);
  const [menu, setMenu] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SavedOutfit | null>(null);
  const [notice, setNotice] = useState<{ id: string; names: string[] } | null>(null);
  const full = list.length >= MAX_OUTFITS;

  const wear = (o: SavedOutfit) => {
    const missing = missingPieces(o, ctx);
    dispatch({ type: 'OUTFIT_WEAR', id: o.id });
    setMenu(null);
    setNotice(missing.length ? { id: o.id, names: missing.map((m) => m.name ?? L('a retired item', 'nebeprieinamas daiktas')) } : null);
    try {
      navigator.vibrate?.(12);
    } catch {
      // optional
    }
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title={L('My outfits', 'Mano aprangos')}>
        {list.length === 0 ? (
          <div className="text-center py-6">
            <div className="flex justify-center mb-3">
              <Avatar look={state.character} size={96} />
            </div>
            <p className="text-sm text-white font-semibold">{L('No outfits yet', 'Aprangų dar nėra')}</p>
            <p className="text-[13px] text-slate-400 mt-1 mb-4">
              {L('Dress up, then save the look so you can switch back in one tap.', 'Apsirenk ir išsaugok, kad vienu paspaudimu galėtum grįžti prie šio stiliaus.')}
            </p>
            <button
              onClick={() => onName({ mode: 'save', id: newOutfitId(), name: L('Outfit 1', 'Apranga 1') })}
              className="rounded-xl bg-amber-500 text-[#fff] font-bold text-sm px-4 py-2.5"
            >
              {L('Save what I wear now', 'Išsaugoti, ką dėviu dabar')}
            </button>
          </div>
        ) : (
          <>
            <p className="text-[12px] text-slate-400 mb-3">
              {Lf(`${list.length} of ${MAX_OUTFITS} saved. Tap one to wear it.`, `Išsaugota ${list.length} iš ${MAX_OUTFITS}. Paspausk, kad apsirengtum.`, '{0} of {1} saved. Tap one to wear it.', [list.length, MAX_OUTFITS])}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {list.map((o) => {
                const on = isWearing(state.character, o);
                const preview: Character = { ...state.character, ...o.look } as Character;
                const gaps = missingPieces(o, ctx).length;
                return (
                  <div key={o.id} className={`outfit-card relative rounded-2xl p-2 ${on ? 'is-on' : ''}`} style={menu === o.id ? { zIndex: 20 } : undefined}>
                    <button type="button" onClick={() => wear(o)} className="w-full flex flex-col items-center" aria-label={Lf(`Wear ${o.name}`, `Apsirengti: ${o.name}`, 'Wear {0}', [o.name])}>
                      <Avatar look={preview} size={92} />
                      <span className="mt-1.5 w-full text-[13px] font-semibold text-white truncate text-center px-5">{o.name}</span>
                      <span className="h-4 text-[11px] font-semibold">
                        {on ? (
                          <span className="text-emerald-400">{L('Wearing', 'Dėvi')}</span>
                        ) : gaps ? (
                          <span className="text-amber-400">{Lf(`${gaps} missing`, `Trūksta: ${gaps}`, '{0} missing', [gaps])}</span>
                        ) : null}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMenu(menu === o.id ? null : o.id)}
                      aria-label={L('More', 'Daugiau')}
                      aria-expanded={menu === o.id}
                      className="absolute top-1 right-1 w-8 h-8 rounded-full flex items-center justify-center text-slate-300 hover:bg-white/10"
                    >
                      <span className="text-lg leading-none -mt-1.5">…</span>
                    </button>
                    {menu === o.id && (
                      <div className="outfit-menu absolute z-10 right-1 top-9 w-[170px] rounded-xl p-1 shadow-xl">
                        <MenuItem onClick={() => wear(o)}>{L('Wear', 'Apsirengti')}</MenuItem>
                        <MenuItem
                          onClick={() => {
                            dispatch({ type: 'OUTFIT_UPDATE', id: o.id });
                            setMenu(null);
                          }}
                        >
                          {L('Save current look here', 'Įrašyti dabartinį stilių')}
                        </MenuItem>
                        <MenuItem
                          onClick={() => {
                            setMenu(null);
                            onName({ mode: 'rename', id: o.id, name: o.name });
                          }}
                        >
                          {L('Rename', 'Pervadinti')}
                        </MenuItem>
                        <MenuItem
                          disabled={full}
                          onClick={() => {
                            setMenu(null);
                            onName({ mode: 'duplicate', id: newOutfitId(), from: o.id, name: `${o.name} 2`.slice(0, MAX_NAME) });
                          }}
                        >
                          {L('Duplicate', 'Kopijuoti')}
                        </MenuItem>
                        <MenuItem
                          danger
                          onClick={() => {
                            setMenu(null);
                            setDeleting(o);
                          }}
                        >
                          {L('Delete', 'Ištrinti')}
                        </MenuItem>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {notice && (
              <p className="mt-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[12px] text-amber-200 px-3 py-2" role="status">
                {Lf(`You don't have ${notice.names.join(', ')} any more, so you kept what you had on there.`, `Nebeturi: ${notice.names.join(', ')}, todėl ten liko tai, ką dėvėjai.`, 'You don\'t have {0} any more, so you kept what you had on there.', [notice.names.join(', ')])}
              </p>
            )}
            <button
              disabled={full}
              onClick={() => onName({ mode: 'save', id: newOutfitId(), name: Lf(`Outfit ${list.length + 1}`, `Apranga ${list.length + 1}`, 'Outfit {0}', [list.length + 1]) })}
              className="mt-4 w-full rounded-xl bg-amber-500 disabled:bg-white/10 disabled:text-slate-500 text-[#fff] font-bold text-sm py-2.5"
            >
              {full ? Lf(`You can keep ${MAX_OUTFITS} outfits`, `Galima turėti ${MAX_OUTFITS} aprangų`, 'You can keep {0} outfits', [MAX_OUTFITS]) : L('Save what I wear now', 'Išsaugoti, ką dėviu dabar')}
            </button>
            <p className="mt-2 text-[11px] text-slate-500 text-center">
              {L('Deleting an outfit never removes the clothes from your Style.', 'Ištrynus aprangą, drabužiai iš tavo stiliaus nedingsta.')}
            </p>
          </>
        )}
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        title={L('Delete outfit?', 'Ištrinti aprangą?')}
        message={Lf(`"${deleting?.name ?? ''}" will be removed. You keep every item in it.`, `„${deleting?.name ?? ''}" bus ištrinta. Visi jos daiktai lieka tau.`, '"{0}" will be removed. You keep every item in it.', [deleting?.name ?? ''])}
        confirmLabel={L('Delete', 'Ištrinti')}
        danger
        onConfirm={() => {
          if (deleting) dispatch({ type: 'OUTFIT_DELETE', id: deleting.id });
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

function MenuItem({ children, onClick, danger, disabled }: { children: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`w-full text-left rounded-lg px-3 py-2 text-[13px] font-semibold hover:bg-white/10 disabled:opacity-40 ${danger ? 'text-red-400' : 'text-slate-100'}`}
    >
      {children}
    </button>
  );
}

function NameOutfit({ dialog, onClose }: { dialog: NameDialog; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const [name, setName] = useState('');
  const [forId, setForId] = useState<string | null>(null);
  // A fresh dialog starts from its suggested name.
  if (dialog && forId !== dialog.id) {
    setForId(dialog.id);
    setName(dialog.name);
  }
  const title =
    dialog?.mode === 'rename' ? L('Rename outfit', 'Pervadinti aprangą') : dialog?.mode === 'duplicate' ? L('Copy outfit', 'Kopijuoti aprangą') : L('Save outfit', 'Išsaugoti aprangą');
  const submit = () => {
    if (!dialog) return;
    if (dialog.mode === 'save') dispatch({ type: 'OUTFIT_SAVE', id: dialog.id, name });
    else if (dialog.mode === 'rename') dispatch({ type: 'OUTFIT_RENAME', id: dialog.id, name });
    else if (dialog.from) dispatch({ type: 'OUTFIT_DUPLICATE', id: dialog.from, newId: dialog.id, name });
    onClose();
  };
  return (
    <Modal open={!!dialog} onClose={onClose} title={title}>
      {dialog?.mode === 'save' && (
        <div className="flex justify-center mb-3">
          <Avatar look={state.character} size={96} alive />
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="block text-[12px] text-slate-400 mb-1.5" htmlFor="outfit-name">
          {L('Name', 'Pavadinimas')}
        </label>
        <input
          id="outfit-name"
          value={name}
          maxLength={MAX_NAME}
          onChange={(e) => setName(e.target.value)}
          placeholder={L('Gym day, Party, Cozy…', 'Sporto diena, Vakarėlis, Jauku…')}
          className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-white text-[15px] outline-none focus:border-amber-400"
        />
        <div className="flex gap-2.5 mt-4">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl bg-white/5 border border-white/10 text-white font-semibold py-2.5">
            {L('Cancel', 'Atšaukti')}
          </button>
          <button type="submit" className="flex-1 rounded-xl bg-amber-500 text-[#fff] font-bold py-2.5">
            {dialog?.mode === 'rename' ? L('Rename', 'Pervadinti') : L('Save', 'Išsaugoti')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
