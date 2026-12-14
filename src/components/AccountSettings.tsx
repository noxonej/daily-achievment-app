import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { useAuth } from '../store/AuthContext';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';
import { Toggle } from './AuthGate';
import { locale } from '../lib/locale';
import { loadSession } from '../lib/firebase';
import { deleteMyCloudData } from '../lib/cloudErase';
import { disconnectFriends } from '../lib/friends';
import { googleSignOut } from '../lib/google';
import { L } from '../lib/lang';

/** Account card in Settings: PIN, remember-me, switch / sign out, delete. */
export function AccountSettings() {
  const auth = useAuth();
  const { state } = useApp();
  const [pinOpen, setPinOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmCloud, setConfirmCloud] = useState(false);
  const [cloudMsg, setCloudMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [erasing, setErasing] = useState(false);
  if (!auth) return null;
  const { account } = auth;

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center gap-3">
        <Avatar look={state.character} size={52} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-white truncate">{account.name}</p>
          <p className="text-xs text-slate-400">
            {L('Account on this device', 'Paskyra šiame įrenginyje')} · {account.pinHash ? L('PIN lock on', 'PIN užraktas įjungtas') : L('No PIN lock', 'Be PIN užrakto')} · {L('since', 'nuo')} {new Date(account.createdAt).toLocaleDateString(locale(), { month: 'short', year: 'numeric' })}
          </p>
        </div>
      </div>

      <div className="mt-4 divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] overflow-hidden">
        <button onClick={() => setPinOpen(true)} className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-white/[0.03]">
          <Icon name="🔒" size={17} className="text-amber-300" />
          <span className="flex-1 text-sm text-slate-200">{account.pinHash ? L('Change or remove the PIN lock', 'Keisti arba pašalinti PIN užraktą') : L('Lock with a PIN', 'Užrakinti PIN kodu')}</span>
          <span className="text-slate-500">›</span>
        </button>
        {account.pinHash && (
          <div className="flex items-center gap-3 px-3.5 py-3">
            <Icon name="📱" size={17} className="text-amber-300" />
            <span className="flex-1 text-sm text-slate-200">
              {L('Remember me on this device', 'Prisiminti mane šiame įrenginyje')}
              <span className="block text-[11px] text-slate-500">{L('Off = ask for your PIN each time the app opens', 'Išjungta = PIN klausiama kaskart atidarius programėlę')}</span>
            </span>
            <Toggle on={account.remember} onChange={(v) => auth.update({ remember: v })} label={L('Remember me on this device', 'Prisiminti mane šiame įrenginyje')} />
          </div>
        )}
        <button onClick={() => auth.signOut()} className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-white/[0.03]">
          <Icon name="🔄" size={17} className="text-amber-300" />
          <span className="flex-1 text-sm text-slate-200">{L('Switch account or sign out', 'Keisti paskyrą arba atsijungti')}</span>
          <span className="text-slate-500">›</span>
        </button>
      </div>

      <p className="text-[11px] text-slate-500 mt-3 leading-relaxed">
        {account.google
          ? L('Your progress is backed up to Google. On a new phone, tap Continue with Google to get it back.', 'Tavo progresas saugomas Google. Naujame telefone bakstelėk „Tęsti su Google“ ir jį atgausi.')
          : 'Accounts live on this phone. Connect Google above (or export a backup) to use yours on another phone.'}
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
        <button onClick={() => setConfirmDelete(true)} className="text-xs font-semibold text-red-300/80 hover:text-red-300">
          {L('Delete this account', 'Ištrinti šią paskyrą')}
        </button>
        {loadSession(account.id) && (
          <button onClick={() => setConfirmCloud(true)} disabled={erasing} className="text-xs font-semibold text-red-300/80 hover:text-red-300 disabled:opacity-50">
            {erasing ? 'Deleting…' : L('Delete my cloud data', 'Ištrinti mano duomenis debesyje')}
          </button>
        )}
      </div>
      {cloudMsg && <p className={`text-xs mt-2 ${cloudMsg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{cloudMsg.text}</p>}
      <ConfirmDialog
        open={confirmCloud}
        title={L('Delete your cloud data?', 'Ištrinti tavo duomenis debesyje?')}
        message={L('This deletes everything Squzo saved in its cloud: your backup, friend profile and code, friends, requests, shared activity, cheers, leaderboard entries, notification plan and steps inbox, and your Squzo cloud sign-in. Friends will no longer see you. If daily motivation stays on, this phone saves a new notification plan (turn it off in Settings → Notifications). What\'s on this phone stays. Your Google Drive copy stays too (delete it in Google Drive → Settings → Manage apps). This can\'t be undone.', 'Bus ištrinta viskas, ką Squzo išsaugojo debesyje: atsarginė kopija, draugo profilis ir kodas, draugai, kvietimai, bendrinama veikla, palaikymai, lentelės įrašai, pranešimų planas, žingsnių dėžutė ir tavo Squzo prisijungimas debesyje. Draugai tavęs nebematys. Jei dienos motyvacija liks įjungta, šis telefonas išsaugos naują pranešimų planą (išjunk tai Nustatymai → Pranešimai). Tai, kas yra šiame telefone, lieka. Tavo Google Drive kopija taip pat lieka (ištrink ją Google Drive → Nustatymai → Tvarkyti programas). To atšaukti negalima.')}
        confirmLabel={L('Delete cloud data', 'Ištrinti duomenis debesyje')}
        danger
        onCancel={() => setConfirmCloud(false)}
        onConfirm={() => {
          setConfirmCloud(false);
          setErasing(true);
          setCloudMsg(null);
          deleteMyCloudData(account.id, { stepsToken: state.stepsToken })
            .then(() => {
              disconnectFriends(account.id);
              void googleSignOut();
              auth.update({ google: undefined });
              setCloudMsg({ ok: true, text: L('Done. Your cloud data is deleted and this phone is signed out of Google.', 'Atlikta. Tavo duomenys debesyje ištrinti, o šis telefonas atjungtas nuo Google.') });
            })
            .catch((e: unknown) => setCloudMsg({ ok: false, text: e instanceof Error ? e.message : L('Something went wrong. Try again.', 'Kažkas nepavyko. Bandyk dar kartą.') }))
            .finally(() => setErasing(false));
        }}
      />

      <PinModal open={pinOpen} hasPin={!!account.pinHash} onClose={() => setPinOpen(false)} onSave={async (pin) => {
        await auth.setPin(pin);
        setPinOpen(false);
      }} />
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${account.name}'s account?`}
        message={L('This removes the account and all its quests, plan, money and character from this phone. Export a backup first if you might want it back. This can\'t be undone.', 'Iš šio telefono bus pašalinta paskyra ir visos jos užduotys, planas, pinigai ir personažas. Jei gali prireikti, pirma eksportuok atsarginę kopiją. To atšaukti negalima.')}
        confirmLabel={L('Delete forever', 'Ištrinti visam laikui')}
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => auth.remove()}
      />
    </div>
  );
}

function PinModal({ open, hasPin, onClose, onSave }: { open: boolean; hasPin: boolean; onClose: () => void; onSave: (pin: string | null) => Promise<void> }) {
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const ok = /^\d{4}$/.test(pin) && pin === pin2;
  const field = 'w-full rounded-xl bg-white/5 border border-white/10 px-3 h-12 text-center text-2xl tracking-[0.5em] text-white focus:outline-none focus:border-amber-400/60';
  return (
    <Modal open={open} onClose={onClose} title={hasPin ? L('Change PIN lock', 'Keisti PIN užraktą') : L('Lock with a PIN', 'Užrakinti PIN kodu')}>
      <p className="text-xs text-slate-400 -mt-1 mb-3">{L('Lock (keeps others from opening your account on this phone). It doesn\'t encrypt your data.', 'Užraktas (neleidžia kitiems šiame telefone atidaryti tavo paskyros). Duomenų jis nešifruoja.')}</p>
      <div className="space-y-3">
        <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="••••" aria-label={L('New PIN', 'Naujas PIN')} className={field} />
        <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="••••" aria-label={L('Repeat new PIN', 'Pakartok naują PIN')} className={field} />
        {pin2.length === 4 && pin !== pin2 && <p className="text-xs text-red-300">{L('The PINs don\'t match.', 'PIN kodai nesutampa.')}</p>}
        <button disabled={!ok} onClick={() => void onSave(pin).then(() => { setPin(''); setPin2(''); })} className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-bold py-3">
          {L('Save PIN', 'Išsaugoti PIN')}
        </button>
        {hasPin && (
          <button onClick={() => void onSave(null)} className="w-full py-2 text-sm font-semibold text-red-300">
            {L('Remove PIN', 'Pašalinti PIN')}
          </button>
        )}
      </div>
    </Modal>
  );
}
