import { useState, type ReactNode } from 'react';
import { SITE_ORIGIN } from '../lib/config';
import { useApp } from '../store/AppContext';
import { Modal } from './Modal';
import { Check, Copy } from 'lucide-react';
import { inboxUrl, newStepsToken, readInbox } from '../lib/healthSteps';
import { L, Lf } from '../lib/lang';
import { locale } from '../lib/locale';

/**
 * Step-by-step guide for the iPhone Shortcut that sends Apple Health steps to Squzo, plus a test button.
 * Android has no Shortcut that can read steps, so there the in-app counter and typing the total stay.
 */
export function HealthStepsSetup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const [token] = useState(() => state.stepsToken ?? newStepsToken());
  const [copied, setCopied] = useState(false);
  const [test, setTest] = useState<'idle' | 'checking' | 'none' | number>('idle');
  const url = inboxUrl(token);
  const save = () => {
    if (!state.stepsToken) dispatch({ type: 'SET_STEPS_TOKEN', token });
  };
  const copy = async () => {
    save();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the link is shown below so it can be selected by hand.
    }
  };
  const check = async () => {
    save();
    setTest('checking');
    const n = await readInbox(token);
    if (n) dispatch({ type: 'SYNC_STEPS_TOTAL', steps: n });
    setTest(n ?? 'none');
  };
  const synced = state.stepSync;

  return (
    <Modal open={open} onClose={onClose} title={L('Steps from Apple Health', 'Žingsniai iš Apple Health')}>
      <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
        <p>
          {L('Squzo counts steps while it\'s open. To get', 'Squzo skaičiuoja žingsnius, kol yra atidaryta. Kad gautum')} <b className="text-white">{L('every step from your whole day', 'kiekvieną visos dienos žingsnį')}</b>{L(', even with Squzo closed, let your iPhone send the number from Apple Health. You set this up once (about 3 minutes).', ', net uždarius Squzo, leisk iPhone siųsti skaičių iš Apple Health. Nustatysi vieną kartą (apie 3 minutes).')}
        </p>

        <ol className="space-y-3">
          <Step n={1}>
            {L('Open the', 'Atidaryk')} <b className="text-white">Shortcuts</b> {L('app, tap', 'programėlę, bakstelėk')} <b className="text-white">+</b> {L('and name it', 'ir pavadink')} <i>Squzo steps</i>.
          </Step>
          <Step n={2}>
            {L('Add', 'Pridėk')} <b className="text-white">Find Health Samples</b>{L(': Type', ': tipas')} <i>Steps</i>{L(', Start Date', ', pradžios data')} <i>is today</i>{L(', Group By', ', grupuoti pagal')} <i>Day</i>.
          </Step>
          <Step n={3}>
            {L('Add', 'Pridėk')} <b className="text-white">Calculate Statistics</b>: <i>Sum</i> {L('of Health Samples.', 'iš Health Samples.')}
          </Step>
          <Step n={4}>
            {L('Add', 'Pridėk')} <b className="text-white">Get Contents of URL</b> {L('and paste your link:', 'ir įklijuok savo nuorodą:')}
            <button onClick={copy} className="mt-2 w-full flex items-center gap-2 rounded-xl bg-amber-600 text-white font-bold px-3 py-2.5 justify-center">
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? L('Link copied', 'Nuoroda nukopijuota') : L('Copy my link', 'Kopijuoti mano nuorodą')}
            </button>
            <span className="mt-1.5 block text-[11px] text-slate-500 break-all select-all">{url}</span>
            {L('Then tap', 'Tada bakstelėk')} <i>Show More</i>{L(': Method', ': metodas')} <b className="text-white">PATCH</b> {L('(not GET, or nothing is sent), Request Body', '(ne GET, kitaip nieko nebus išsiųsta), užklausos turinys')} <b className="text-white">JSON</b>{L('. Add a field', '. Pridėk lauką')} <code className="text-white">fields</code> {L('(Dictionary), inside it', '(Dictionary), jame')}{' '}
            <code className="text-white">steps</code> {L('(Dictionary), inside that', '(Dictionary), o jame')} <code className="text-white">doubleValue</code> {L('(Number) and pick', '(Number) ir pasirink')} <i>Statistics</i>.
            {' '}{L('Under', 'Skiltyje')} <i>Headers</i> {L('add', 'pridėk')} <code className="text-white">Referer</code> {L('with the value', 'su reikšme')} <code className="text-white break-all">{SITE_ORIGIN}/</code> {L('(Squzo\'s database only answers its own website).', '(Squzo duomenų bazė atsako tik savo svetainei).')}
          </Step>
          <Step n={5}>{L('Tap ▶ once. Allow Health when iPhone asks, then come back and test it below.', 'Vieną kartą bakstelėk ▶. Kai iPhone paklaus, leisk Health, tada grįžk ir išbandyk žemiau.')}</Step>
          <Step n={6}>
            {L('Make it automatic:', 'Padaryk tai automatiškai:')} <b className="text-white">Automation</b> {L('tab →', 'skirtukas →')} <b className="text-white">+</b> → <i>Time of Day</i>{L(', pick a time, choose', ', pasirink laiką, pasirink')}{' '}
            <i>Run Immediately</i> {L('and your shortcut. Add a few (for example 12:00, 17:00 and 21:00).', 'ir savo trumpinį. Pridėk kelis (pavyzdžiui, 12:00, 17:00 ir 21:00).')}
          </Step>
        </ol>

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <button onClick={check} disabled={test === 'checking'} className="w-full rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-white font-bold py-2 disabled:opacity-60">
            {test === 'checking' ? 'Checking…' : L('Test: get my steps now', 'Testas: gauti mano žingsnius dabar')}
          </button>
          <p className="mt-2 text-xs text-slate-400" aria-live="polite">
            {typeof test === 'number'
              ? Lf(`It works: ${test.toLocaleString()} steps today.`, `Veikia: šiandien ${test.toLocaleString()} žingsn.`, 'It works: {0} steps today.', [test.toLocaleString()])
              : test === 'none'
                ? L('Nothing from today yet. In the shortcut, open Get Contents of URL → Show More and check that Method is PATCH and Request Body is JSON. Run it once, then test again.', 'Šiandien dar nieko negauta. Trumpinyje atidaryk Get Contents of URL → Show More ir patikrink, kad metodas būtų PATCH, o užklausos turinys JSON. Paleisk kartą ir išbandyk dar kartą.')
                : synced
                  ? Lf(`Last synced ${new Date(synced.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })}: ${synced.steps.toLocaleString()} steps.`, `Paskutinį kartą sinchronizuota ${new Date(synced.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })}: ${synced.steps.toLocaleString()} žingsn.`, 'Last synced {0}: {1} {2|step|steps}.', [new Date(synced.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }), synced.steps.toLocaleString(locale()), synced.steps])
                  : L('Not connected yet.', 'Dar neprijungta.')}
          </p>
        </div>

        <p className="text-xs text-slate-500">
          {L('On Android, Squzo counts while it\'s open. For the full day, type the total from Google Fit or Samsung Health into the box on the quest.', 'Android telefone Squzo skaičiuoja, kol yra atidaryta. Visos dienos sumą įvesk iš Google Fit ar Samsung Health į laukelį užduotyje.')}
        </p>
      </div>
    </Modal>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-6 h-6 rounded-full bg-amber-500/15 text-amber-300 text-xs font-bold flex items-center justify-center tabular-nums">{n}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  );
}
