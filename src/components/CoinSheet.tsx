import { useApp } from '../store/AppContext';
import { coinBreakdown, coinPace, daysToAfford, shopOutlook } from '../lib/coins';
import { L, Lf } from '../lib/lang';
import { Modal } from './Modal';
import { Coin } from './Coin';
import { Icon } from './Icon';
import { VEHICLES } from '../world/catalog';

/**
 * "What are coins?" (2026-12-01). Opens from the coin balance. Explains, with your own numbers:
 * how coins are earned, where yours went, what you can buy now and how long the next thing takes.
 * Coins are game points, never real money: that lives in the Money tab.
 */
export function CoinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, stats } = useApp();
  const b = coinBreakdown(state, stats.totalXp);
  const pace = coinPace(state);
  const shop = shopOutlook(state, b.balance, stats.level);
  const nextDays = shop.next ? daysToAfford(shop.next.coins, b.balance, pace) : null;
  const n = (v: number) => v.toLocaleString();
  const spent: Array<[string, number]> = [
    [L('Home, furniture, cars', 'Namai, baldai, mašinos'), b.world],
    [L('Outfits and style', 'Apranga ir stilius'), b.style],
    [L('Your own rewards', 'Tavo apdovanojimai'), b.rewards],
    [L('Streak shields', 'Serijos skydai'), b.shields],
  ];
  // Latest sales first (world/sell.ts); "Where they went" already counts them as money back.
  const sales = [...(state.world?.sales ?? [])].reverse().slice(0, 8);
  const spentTotal = spent.reduce((a, [, v]) => a + v, 0);
  const kind = { decor: L('furniture', 'baldai'), vehicle: L('vehicle', 'transportas'), home: L('home', 'namai') };

  return (
    <Modal open={open} onClose={onClose} title={L('Your coins', 'Tavo monetos')}>
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
          <Coin size={28} />
          <div className="flex-1 min-w-0">
            <p className="num-px text-[28px] leading-none text-white">{n(b.balance)}</p>
            <p className="text-xs text-slate-400 mt-1">
              {pace > 0 ? Lf(`About ${n(pace)} a day lately`, `Pastaruoju metu apie ${n(pace)} per dieną`, 'About {0} a day lately', [n(pace)]) : L('Finish a quest to start earning', 'Atlik užduotį ir pradėk uždirbti')}
            </p>
          </div>
        </div>

        <section>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">{L('How you earn', 'Kaip uždirbti')}</p>
          <ul className="space-y-1.5 text-[13px] text-slate-200">
            <li className="flex gap-2"><Icon name="✓" size={15} className="text-emerald-300 mt-0.5" />{L('Every XP from a quest is 1 coin.', 'Kiekvienas užduoties XP yra 1 moneta.')}</li>
            <li className="flex gap-2"><Icon name="df:chest" size={15} className="text-amber-300 mt-0.5" />{L('Chests, the daily reward and invites add bonus coins.', 'Skrynios, dienos prizas ir pakvietimai duoda papildomų monetų.')}</li>
            <li className="flex gap-2"><Icon name="💡" size={15} className="text-sky-300 mt-0.5" />{L('Proof and right answers give full XP. Repeats of the same activity give none.', 'Įrodymas ir teisingi atsakymai duoda pilną XP. Ta pati veikla dar kartą – nieko.')}</li>
          </ul>
          <div className="grid grid-cols-2 gap-2 mt-2.5">
            <Tile label={L('From quests', 'Iš užduočių')} value={n(b.fromXp)} />
            <Tile label={L('Bonus coins', 'Premijos')} value={n(b.bonus)} />
          </div>
        </section>

        <section>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">{L('Where they went', 'Kur išleista')}</p>
          {spentTotal === 0 ? (
            <p className="text-[13px] text-slate-400">{L('Nothing spent yet.', 'Dar nieko neišleista.')}</p>
          ) : (
            <ul className="space-y-1">
              {spent.filter(([, v]) => v > 0).map(([label, v]) => (
                <li key={label} className="flex items-center gap-2 text-[13px]">
                  <span className="flex-1 text-slate-300">{label}</span>
                  <span className="tabular-nums font-semibold text-white">−{n(v)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {sales.length > 0 && (
          <section>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">{L('Sold or given away', 'Parduota ar atiduota')}</p>
            <ul className="space-y-1">
              {sales.map((s) => (
                <li key={s.tx} className="flex items-center gap-2 text-[13px]">
                  <span className="flex-1 min-w-0 truncate text-slate-300">{s.gift ? Lf(`Gave away ${VEHICLES.find((v) => v.id === s.id)?.name ?? s.id}`, `Atiduota: ${VEHICLES.find((v) => v.id === s.id)?.name ?? s.id}`, 'Gave away {0}', [VEHICLES.find((v) => v.id === s.id)?.name ?? s.id]) : Lf(`Sold ${VEHICLES.find((v) => v.id === s.id)?.name ?? s.id}`, `Parduota: ${VEHICLES.find((v) => v.id === s.id)?.name ?? s.id}`, 'Sold {0}', [VEHICLES.find((v) => v.id === s.id)?.name ?? s.id])}</span>
                  <span className="tabular-nums font-semibold text-white">+{n(s.coins)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">{L('What you can buy', 'Ką gali nusipirkti')}</p>
          <p className="text-[13px] text-slate-200">
            {shop.affordable > 0
              ? Lf(`${shop.affordable} things in the World shop are in reach right now.`, `${shop.affordable} daiktai Pasaulio parduotuvėje jau tau įkandami.`, '{0} things in the World shop are in reach right now.', [shop.affordable])
              : L('Nothing in reach yet. Keep going!', 'Kol kas nieko. Tęsk!')}
          </p>
          {shop.cheapest.length > 0 && (
            <ul className="mt-1.5 space-y-1">
              {shop.cheapest.map((x) => (
                <li key={x.id} className="flex items-center gap-2 text-[13px]">
                  <span className="flex-1 min-w-0 truncate text-slate-300">
                    {x.name} <span className="text-slate-500">· {kind[x.kind]}</span>
                  </span>
                  <span className="flex items-center gap-1 tabular-nums font-semibold text-white"><Coin size={12} />{n(x.coins)}</span>
                </li>
              ))}
            </ul>
          )}
          {shop.next && (
            <p className="mt-2.5 rounded-xl bg-amber-500/10 border border-amber-400/20 px-3 py-2 text-[13px] text-amber-100">
              {L('Next goal', 'Kitas tikslas')}: <b>{shop.next.name}</b> ({n(shop.next.coins)}).{' '}
              {shop.next.level > stats.level && <>{Lf(`Opens at LV ${shop.next.level}.`, `Atsirakina LV ${shop.next.level}.`, 'Opens at LV {0}.', [shop.next.level])} </>}
              {nextDays === 0
                ? null
                : nextDays !== null
                  ? Lf(`About ${nextDays} ${nextDays === 1 ? 'day' : 'days'} of coins at your pace.`, `Apie ${nextDays} d. tavo tempu.`, 'About {0} {0|day|days} of coins at your pace.', [nextDays])
                  : L('Earn a few days in a row to see how long it takes.', 'Uždirbk kelias dienas iš eilės, ir pamatysi, kiek užtruks.')}
            </p>
          )}
        </section>

        <p className="text-xs text-slate-400 leading-relaxed border-t border-white/10 pt-3">
          {L(
            'Coins are game points. They are not real money and can’t be cashed out. Your real money (income, spending, savings) lives in the Money tab and never mixes with coins.',
            'Monetos yra žaidimo taškai. Tai ne tikri pinigai ir jų negalima išsigryninti. Tavo tikri pinigai (pajamos, išlaidos, santaupos) yra skiltyje Pinigai ir su monetomis nesimaišo.',
          )}
        </p>
      </div>
    </Modal>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/20 border border-white/[0.06] p-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="font-display text-base font-extrabold tabular-nums mt-0.5 text-white">{value}</p>
    </div>
  );
}
