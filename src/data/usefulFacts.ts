import type { DiscoverCat } from './discover';

/**
 * Useful fact of the day (2026-12-16). Jonas loves Daily 5: "very nice idea to get random facts that
 * are useful". One short fact a day, shown on the Daily 5 card and after the quiz, picked so you see
 * every fact once before any comes back.
 *
 * Rules: true and well established, useful in real life (money, health, safety, study, people), one
 * idea, short enough to read in ten seconds. Text is [English, Lithuanian].
 */
export interface UsefulFact {
  id: string;
  cat: DiscoverCat;
  text: readonly [string, string];
}

const F = (id: string, cat: DiscoverCat, en: string, lt: string): UsefulFact => ({ id, cat, text: [en, lt] });

export const USEFUL_FACTS: UsefulFact[] = [
  /* ---------------------------------------------------------------- money */
  F('f-latte', 'finance', '€3 a day is about €1,100 a year. Small daily spends are the biggest hidden budget item for most people.', '3 € per dieną yra apie 1 100 € per metus. Smulkios kasdienės išlaidos daugeliui yra didžiausia nematoma biudžeto dalis.'),
  F('f-24h', 'finance', 'Waiting 24 hours before buying something you want cuts most impulse buys: the urge usually fades by tomorrow.', 'Palaukus 24 valandas prieš perkant tai, ko norisi, dauguma impulsyvių pirkinių atkrenta: noras dažniausiai praeina iki ryto.'),
  F('f-unit', 'finance', 'The bigger pack is not always cheaper. The small “price per kg” label on the shelf tells you the truth.', 'Didesnė pakuotė ne visada pigesnė. Tiesą parodo mažas „kaina už kg“ užrašas ant lentynos.'),
  F('f-free-trial', 'finance', 'Free trials turn into paid plans automatically. Set a phone reminder the day you sign up.', 'Nemokami bandomieji laikotarpiai automatiškai tampa mokami. Užsiregistravęs iškart nusistatyk priminimą telefone.'),
  F('f-start-early', 'finance', 'Saving the same amount from 18 instead of 28 can leave you with about twice as much at 60, because of compounding.', 'Taupant tą pačią sumą nuo 18, o ne nuo 28 metų, 60-ies gali turėti maždaug dvigubai daugiau dėl sudėtinių palūkanų.'),
  F('f-bank-call', 'finance', 'A real bank will never ask for your PIN or full card details by phone, text or email.', 'Tikras bankas niekada neprašys tavo PIN kodo ar visų kortelės duomenų telefonu, žinute ar el. paštu.'),
  F('f-round', 'finance', 'Many banking apps can round each card payment up and save the change. You barely notice it.', 'Daug bankų programėlių gali suapvalinti kiekvieną mokėjimą kortele ir atidėti grąžą. Beveik nepajunti.'),
  F('f-receipt', 'finance', 'Keep receipts for bigger purchases: in the EU, goods have at least a 2-year legal guarantee.', 'Saugok didesnių pirkinių čekius: ES prekėms galioja bent 2 metų teisinė garantija.'),
  F('f-online-return', 'finance', 'In the EU, most things bought online can be returned within 14 days, no reason needed.', 'ES daugumą internetu pirktų prekių galima grąžinti per 14 dienų be jokios priežasties.'),
  F('f-salary-talk', 'finance', 'People who politely ask for a higher starting pay often get it. The worst answer is usually just “no”.', 'Žmonės, kurie mandagiai paprašo didesnio pradinio atlyginimo, dažnai jį gauna. Blogiausias atsakymas dažniausiai tiesiog „ne“.'),
  F('f-cash-envelope', 'finance', 'Paying with cash makes spending feel more real, so people tend to spend less than with a card.', 'Mokant grynaisiais išlaidos jaučiasi tikresnės, todėl žmonės linkę išleisti mažiau nei kortele.'),
  F('f-wants-list', 'finance', 'Writing a “want list” and buying only from it, a month later, stops most regret purchases.', 'Užsirašius „norų sąrašą“ ir perkant iš jo tik po mėnesio, išvengiama daugumos pirkinių, dėl kurių gailiesi.'),
  /* ---------------------------------------------------------------- mind & study */
  F('f-test-yourself', 'psychology', 'Testing yourself beats re-reading. Close the book and write what you remember: it sticks far better.', 'Pasitikrinti save geriau nei perskaityti dar kartą. Užverk knygą ir užrašyk, ką prisimeni: įsimena daug geriau.'),
  F('f-spacing', 'psychology', 'Studying 20 minutes on 3 days beats one hour in one go. Gaps make the brain work to remember.', 'Mokytis po 20 minučių 3 dienas geriau nei valandą vienu kartu. Tarpai priverčia smegenis stengtis prisiminti.'),
  F('f-phone-room', 'psychology', 'Even a phone lying face down on the desk can pull at your attention. Another room works best.', 'Net apverstas telefonas ant stalo gali blaškyti dėmesį. Geriausia, kai jis kitame kambaryje.'),
  F('f-multitask', 'psychology', 'Multitasking is really fast switching, and every switch costs time and mistakes.', 'Daryti kelis darbus vienu metu iš tikrųjų yra greitas perjungimas, o kiekvienas perjungimas kainuoja laiko ir klaidų.'),
  F('f-name-feeling', 'psychology', 'Naming a feeling (“I’m nervous”) calms the brain’s alarm a little. Saying it helps more than hiding it.', 'Įvardijus jausmą („aš nervinuosi“), smegenų pavojaus signalas šiek tiek nurimsta. Pasakyti padeda labiau nei slėpti.'),
  F('f-walk-think', 'psychology', 'A short walk helps people come up with more ideas than sitting still.', 'Trumpas pasivaikščiojimas padeda sugalvoti daugiau idėjų nei sėdėjimas vietoje.'),
  F('f-teach', 'psychology', 'Explaining something to someone else is one of the fastest ways to learn it yourself.', 'Paaiškinti ką nors kitam yra vienas greičiausių būdų tai išmokti pačiam.'),
  F('f-handwrite', 'psychology', 'Notes in your own words, by hand, are remembered better than copying slides word for word.', 'Užrašai savais žodžiais, ranka, įsimenami geriau nei skaidrių perrašymas žodis į žodį.'),
  F('f-decision-fatigue', 'psychology', 'Willpower gets tired over the day. Do your hardest task early and decide routines in advance.', 'Valia per dieną pavargsta. Sunkiausią darbą daryk anksčiau, o rutiną nuspręsk iš anksto.'),
  F('f-smile-talk', 'psychology', 'People remember how you made them feel much longer than what you said.', 'Žmonės daug ilgiau prisimena, kaip jautėsi su tavimi, nei ką pasakei.'),
  F('f-goal-write', 'psychology', 'Writing down a goal with a plan (“when X, I will Y”) makes you much more likely to do it.', 'Užsirašius tikslą su planu („kai bus X, aš darysiu Y“), tikimybė jį įvykdyti gerokai išauga.'),
  F('f-boredom', 'psychology', 'A bit of boredom is good for you: it is when the brain makes new connections and ideas.', 'Truputis nuobodulio naudingas: būtent tada smegenys kuria naujus ryšius ir idėjas.'),
  /* ---------------------------------------------------------------- body & health */
  F('f-2020', 'science', 'Screen eyes? Every 20 minutes, look at something 6 metres away for 20 seconds.', 'Pavargo akys nuo ekrano? Kas 20 minučių 20 sekundžių pažiūrėk į ką nors už 6 metrų.'),
  F('f-teen-sleep', 'science', 'Teenagers need about 8–10 hours of sleep. Less than that hurts memory, mood and sport.', 'Paaugliams reikia maždaug 8–10 valandų miego. Mažiau kenkia atminčiai, nuotaikai ir sportui.'),
  F('f-screen-bed', 'science', 'Bright screens late at night push your sleep later. A 30-minute screen break before bed helps.', 'Ryškūs ekranai vėlai vakare atitolina miegą. Padeda 30 minučių be ekrano prieš miegą.'),
  F('f-hand-wash', 'science', 'Washing hands with soap for 20 seconds removes far more germs than a quick rinse.', 'Plaunant rankas su muilu 20 sekundžių pašalinama daug daugiau mikrobų nei greitai nuskalavus.'),
  F('f-thirst', 'science', 'Feeling tired or getting a headache in the afternoon is often just thirst. Try water first.', 'Nuovargis ar galvos skausmas po pietų dažnai tėra troškulys. Pirma pabandyk atsigerti vandens.'),
  F('f-walk-meal', 'science', 'A 10-minute walk after a meal helps your body handle the sugar from it.', '10 minučių pasivaikščiojimas po valgio padeda organizmui susitvarkyti su cukrumi iš maisto.'),
  F('f-morning-light', 'science', 'Daylight in the morning sets your body clock, so you feel sleepy at the right time at night.', 'Dienos šviesa ryte nustato kūno laikrodį, todėl vakare užsimiega laiku.'),
  F('f-burn-water', 'science', 'For a small burn: cool running water for 20 minutes. No ice, butter or toothpaste.', 'Mažam nudegimui: 20 minučių vėsus tekantis vanduo. Jokio ledo, sviesto ar dantų pastos.'),
  F('f-112', 'science', '112 is the emergency number in every EU country, and it works even without credit on your phone.', '112 yra pagalbos numeris visose ES šalyse ir veikia net be pinigų telefono sąskaitoje.'),
  F('f-protein', 'science', 'Eating some protein at breakfast (eggs, yoghurt, cottage cheese) keeps you full longer than a sweet one.', 'Šiek tiek baltymų pusryčiams (kiaušiniai, jogurtas, varškė) ilgiau neleidžia išalkti nei saldūs pusryčiai.'),
  F('f-stretch', 'science', 'Muscles grow on rest days, not during the workout. Rest is part of training.', 'Raumenys auga poilsio dienomis, ne treniruotės metu. Poilsis yra treniruotės dalis.'),
  F('f-posture', 'science', 'Looking down at a phone puts a lot of extra load on your neck. Lift the phone to eye level.', 'Žiūrint žemyn į telefoną kaklui tenka daug papildomo krūvio. Pakelk telefoną iki akių lygio.'),
  F('f-sun', 'science', 'You can get sunburnt on a cloudy day: most UV rays pass through clouds.', 'Nudegti galima ir debesuotą dieną: dauguma UV spindulių praeina pro debesis.'),
  F('f-ear', 'science', 'Headphones above 60% volume for hours can slowly damage hearing for good. Keep it lower.', 'Ausinės, kelias valandas grojančios virš 60 % garso, gali pamažu negrįžtamai pakenkti klausai. Laikyk tyliau.'),
  /* ---------------------------------------------------------------- tech & safety */
  F('f-passphrase', 'tech', 'Four random words (“lamp-river-cactus-blue”) make a stronger password than “P@ssw0rd!” and are easier to remember.', 'Keturi atsitiktiniai žodžiai („lempa-upė-kaktusas-mėlyna“) yra stipresnis slaptažodis nei „P@ssw0rd!“ ir lengviau įsimenami.'),
  F('f-reuse', 'tech', 'Reusing one password everywhere means one leaked site can unlock all your accounts.', 'Naudojant vieną slaptažodį visur, vienos svetainės nutekėjimas gali atrakinti visas tavo paskyras.'),
  F('f-link-check', 'tech', 'Before tapping a link in a message, long-press it to see the real address. Fake ones often have small typos.', 'Prieš spausdamas nuorodą žinutėje, ilgai palaikyk ją ir pamatysi tikrą adresą. Netikri dažnai turi mažų klaidų.'),
  F('f-update', 'tech', 'Phone and app updates mostly fix security holes. Updating is one of the easiest ways to stay safe.', 'Telefono ir programėlių atnaujinimai dažniausiai taiso saugumo spragas. Atnaujinti yra vienas lengviausių būdų būti saugiam.'),
  F('f-public-wifi', 'tech', 'On free public Wi-Fi, avoid logging into your bank. Use mobile data for anything important.', 'Prisijungus prie nemokamo viešo Wi-Fi, nesijunk prie banko. Svarbiems dalykams naudok mobilius duomenis.'),
  F('f-backup', 'tech', 'The 3-2-1 backup rule: 3 copies, on 2 different kinds of storage, 1 of them somewhere else.', 'Atsarginių kopijų taisyklė 3-2-1: 3 kopijos, 2 skirtingose laikmenose, 1 iš jų kitoje vietoje.'),
  F('f-screenshot', 'tech', 'Anything you send online can be screenshotted and shared, even from “disappearing” messages.', 'Viską, ką siunti internete, galima nufotografuoti ekrane ir persiųsti, net „dingstančias“ žinutes.'),
  F('f-location', 'tech', 'Photos can store where they were taken. Turn off camera location before posting publicly.', 'Nuotraukose gali būti išsaugota vieta, kur jos padarytos. Prieš skelbdamas viešai, išjunk kameros vietos nustatymą.'),
  F('f-battery-80', 'tech', 'Phone batteries last longest kept between about 20% and 80%, and away from heat.', 'Telefono baterija ilgiausiai tarnauja, kai įkrova laikoma maždaug tarp 20 % ir 80 %, toliau nuo karščio.'),
  F('f-shortcut', 'tech', 'Ctrl+Z (undo), Ctrl+F (find) and Ctrl+Shift+T (reopen closed tab) save hours over a year.', 'Ctrl+Z (atšaukti), Ctrl+F (ieškoti) ir Ctrl+Shift+T (atkurti uždarytą skirtuką) per metus sutaupo valandų.'),
  F('f-ai-check', 'tech', 'AI chatbots can invent facts and sources that sound real. Check anything important somewhere else.', 'Dirbtinio intelekto pokalbių robotai gali išgalvoti tikrai skambančius faktus ir šaltinius. Svarbius dalykus pasitikrink kitur.'),
  /* ---------------------------------------------------------------- business & work */
  F('f-first-line', 'business', 'Put your question or request in the first line of an email. Busy people may not read further.', 'Savo klausimą ar prašymą rašyk pirmoje laiško eilutėje. Užimti žmonės gali neskaityti toliau.'),
  F('f-follow-up', 'business', 'Most replies come after a polite follow-up. No answer in a week? Send one short reminder.', 'Dauguma atsakymų ateina po mandagaus priminimo. Nėra atsakymo per savaitę? Nusiųsk vieną trumpą priminimą.'),
  F('f-on-time', 'business', 'Being on time and doing what you said are rare enough to make you stand out at any job.', 'Būti laiku ir padaryti, ką pažadėjai, yra pakankamai retai, kad išsiskirtum bet kuriame darbe.'),
  F('f-cv', 'business', 'Recruiters often look at a CV for just a few seconds. Put your best thing at the top.', 'Darbdaviai į CV dažnai žiūri vos kelias sekundes. Geriausią dalyką rašyk viršuje.'),
  F('f-ask-help', 'business', 'Asking for advice makes people like you more, not less. Most enjoy being asked.', 'Prašant patarimo, žmonės tave mėgsta labiau, o ne mažiau. Daugumai patinka, kai jų klausia.'),
  F('f-pricing', 'business', 'Beginners usually price too low. If everyone says yes instantly, your price is probably too cheap.', 'Pradedantieji dažniausiai nustato per mažą kainą. Jei visi iškart sutinka, kaina tikriausiai per maža.'),
  F('f-names', 'business', 'Using someone’s name when you thank them makes the thanks feel much more real.', 'Pasakius žmogaus vardą, kai jam dėkoji, padėka atrodo daug nuoširdesnė.'),
  F('f-80-20', 'business', 'The 80/20 rule: often a small part of the work (about 20%) brings most of the results. Find that part first.', 'Taisyklė 80/20: dažnai maža darbo dalis (apie 20 %) duoda didžiąją dalį rezultatų. Pirma surask tą dalį.'),
  F('f-one-task', 'business', 'Writing tomorrow’s top task tonight makes it much more likely you start it first thing.', 'Vakare užsirašius rytojaus svarbiausią darbą, daug didesnė tikimybė, kad jį pradėsi iš pat ryto.'),
  /* ---------------------------------------------------------------- science & world */
  F('f-lightning-30', 'science', 'Thunder less than 30 seconds after lightning means the storm is close enough to be dangerous. Go inside.', 'Jei griaustinis girdisi greičiau nei per 30 sekundžių po žaibo, audra pakankamai arti, kad būtų pavojinga. Eik vidun.'),
  F('f-ice-thick', 'world', 'Ice on a lake needs to be at least about 10 cm thick to walk on safely, and it is thinner near reeds and streams.', 'Kad ežero ledu būtų saugu vaikščioti, jis turi būti bent maždaug 10 cm storio, o prie nendrių ir upelių jis plonesnis.'),
  F('f-honey', 'world', 'Honey never really goes off. Its low water and high sugar stop germs growing.', 'Medus beveik niekada negenda. Mažai vandens ir daug cukraus neleidžia daugintis mikrobams.'),
  F('f-bananas', 'world', 'Bananas ripen other fruit faster: they give off a gas called ethylene. Keep them apart to make fruit last.', 'Bananai pagreitina kitų vaisių nokimą: jie išskiria dujas etileną. Laikyk atskirai, kad vaisiai ilgiau išsilaikytų.'),
  F('f-lightbulb', 'science', 'LED bulbs use about 80% less electricity than old bulbs and last many times longer.', 'LED lemputės sunaudoja apie 80 % mažiau elektros nei senos lemputės ir tarnauja daug kartų ilgiau.'),
  F('f-standby', 'science', 'Chargers and TVs on standby still use a little power all day. A power strip switch stops it.', 'Įkrovikliai ir televizoriai budėjimo režimu visą dieną naudoja šiek tiek elektros. Ilgintuvo jungiklis tai sustabdo.'),
  F('f-fridge', 'science', 'A fridge works best at about 4 °C. Warmer lets bacteria grow faster.', 'Šaldytuvas geriausiai veikia maždaug 4 °C temperatūroje. Šilčiau bakterijos dauginasi greičiau.'),
  F('f-salt-ice', 'science', 'Salt melts ice because salty water freezes at a lower temperature than plain water.', 'Druska tirpdo ledą, nes sūrus vanduo užšąla žemesnėje temperatūroje nei paprastas.'),
  F('f-north-star', 'world', 'At night, the North Star stays almost still above north. Find the Big Dipper and follow its two end stars up.', 'Naktį Šiaurinė žvaigždė beveik nejuda virš šiaurės. Surask Didžiuosius Grįžulo Ratus ir sek dvi galines žvaigždes į viršų.'),
  F('f-moss', 'world', '“Moss grows on the north side of trees” is unreliable. Use the sun or a phone compass instead.', '„Samanos auga šiaurinėje medžio pusėje“ nėra patikima. Geriau naudok saulę arba telefono kompasą.'),
  F('f-languages-brain', 'world', 'Learning a second language at any age trains memory and attention, not just words.', 'Mokantis antros kalbos bet kokio amžiaus treniruojama atmintis ir dėmesys, ne tik žodžiai.'),
  F('f-lt-forests', 'world', 'About a third of Lithuania is covered by forest, and the share has been growing.', 'Apie trečdalį Lietuvos dengia miškai, ir ši dalis auga.'),
  F('f-tap-water', 'world', 'Tap water in Lithuania comes from underground and is safe to drink, so bottled water is usually just extra cost.', 'Vandentiekio vanduo Lietuvoje gaunamas iš požeminių šaltinių ir yra saugus gerti, todėl buteliuose dažniausiai tik papildoma išlaida.'),
  /* ---------------------------------------------------------------- history */
  F('f-cleopatra', 'history', 'Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid.', 'Kleopatra gyveno arčiau Mėnulio nusileidimo laikų nei Didžiosios piramidės statybos.'),
  F('f-oxford', 'history', 'Oxford University was already teaching before the Aztec city Tenochtitlan was founded (1325).', 'Oksfordo universitete jau buvo mokoma prieš įkuriant actekų miestą Tenočtitlaną (1325 m.).'),
  F('f-vilnius-uni', 'history', 'Vilnius University, founded in 1579, is one of the oldest universities in Central and Eastern Europe.', 'Vilniaus universitetas, įkurtas 1579 m., yra vienas seniausių Vidurio ir Rytų Europoje.'),
  F('f-lituanica', 'history', 'In 1933 Darius and Girėnas flew the Lituanica across the Atlantic, about 6,400 km, but crashed in Germany before reaching Kaunas.', '1933 m. Darius ir Girėnas „Lituanica“ perskrido Atlantą, apie 6 400 km, bet sudužo Vokietijoje, nepasiekę Kauno.'),
  F('f-mistakes', 'history', 'Post-it notes, penicillin and microwaves were all discovered by accident while working on something else.', 'Lipnieji lapeliai, penicilinas ir mikrobangų krosnelė buvo atrasti atsitiktinai, dirbant prie kitų dalykų.'),
  /* ---------------------------------------------------------------- skills */
  F('f-knot', 'skills', 'Tie shoelaces with a double loop and they almost never come undone while you run.', 'Raištelius suriš dviguba kilpa ir jie bėgant beveik niekada neatsiriš.'),
  F('f-onion', 'skills', 'A sharp knife makes you cry less over onions: it crushes fewer cells, so less irritating gas escapes.', 'Aštrus peilis pjaustant svogūnus mažiau ašarų: jis sutraiško mažiau ląstelių, todėl išsiskiria mažiau dirginančių dujų.'),
  F('f-pomodoro', 'skills', '25 minutes of focus, 5 minutes of rest, repeat: a simple timer can double what you get done.', '25 minutės susikaupimo, 5 minutės poilsio, kartoti: paprastas laikmatis gali padvigubinti, kiek nuveiki.'),
  F('f-handshake', 'skills', 'In an interview, the first minute matters most: on time, eye contact, a clear hello.', 'Pokalbyje dėl darbo svarbiausia pirma minutė: laiku, žiūrėk į akis, aiškiai pasisveikink.'),
  F('f-stain', 'skills', 'Cold water first for blood and most food stains. Hot water can set them for good.', 'Kraujo ir daugumos maisto dėmių pirma imk šaltą vandenį. Karštas gali jas užfiksuoti visam laikui.'),
  F('f-pasta', 'skills', 'Save a cup of pasta water before draining. A splash makes any sauce smoother.', 'Prieš nupildamas makaronus, pasilik puodelį vandens. Šlakelis bet kokį padažą padaro švelnesnį.'),
  F('f-list-shop', 'skills', 'Shopping hungry makes people buy more snacks. Eat first, bring a list.', 'Apsipirkinėjant alkanam perkama daugiau užkandžių. Pirma pavalgyk, pasiimk sąrašą.'),
];
