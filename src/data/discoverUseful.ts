import type { DiscoverCat, DiscoverQuest } from './discover';
import type { HardQuestion } from './quizHard';

/**
 * 24 more lessons for Daily 5 (2026-12-16), three per learning topic. Jonas: "work more on daily 5,
 * very nice idea to get random facts that are useful". So these lean practical: things you can use
 * this week (money, safety, studying, health, work), each with a hard question and a "use it today".
 *
 * Same rules as discover.ts: plain words, three short points, facts that are well established.
 * They also become Discover quests, like every lesson.
 */

type Opts3 = [string, string, string];
type Opts4 = [string, string, string, string];
interface Useful {
  quest: DiscoverQuest;
  hard: HardQuestion;
  use: string;
}

const U = (
  id: string,
  cat: DiscoverCat,
  icon: string,
  title: string,
  points: [string, string, string],
  easy: [string, Opts3, 0 | 1 | 2, string],
  hard: [string, Opts4, 0 | 1 | 2 | 3, string],
  use: string,
  deeper?: string,
): Useful => ({
  quest: { id, cat, icon, title, what: 'Read the three points, then answer one quick question.', minutes: 3, learn: { points, q: easy[0], options: easy[1], answer: easy[2], why: easy[3], deeper } },
  hard: { q: hard[0], options: hard[1], answer: hard[2], why: hard[3] },
  use,
});

const USEFUL: Useful[] = [
  /* ---------------------------------------------------------------- money */
  U('fin-impulse', 'finance', '🛒', 'Beat impulse buying', [
    'Shops and apps are designed to make you buy now: bright “sale” tags, one-tap pay, saved cards.',
    'A simple rule works: wait 24 hours (or 30 days for big things) before buying anything you didn’t plan.',
    'Most urges fade. What you still want after the wait is usually worth it.',
  ], ['What is the 24-hour rule?', ['Buy within 24 hours or miss out', 'Wait a day before an unplanned purchase', 'Return everything within 24 hours'], 1, 'Waiting lets the urge pass, so you only buy what you still want tomorrow.'],
  ['You see €70 sneakers “40% off, today only”. You didn’t plan to buy shoes. What does the lesson suggest?', ['Buy them: it’s a big discount', 'Wait 24 hours and see if you still want them', 'Buy two pairs to save more', 'Ask the shop to hold them for a month'], 1, 'An unplanned buy plus a “today only” timer is the classic impulse setup. If you still want them tomorrow, decide calmly then.'],
  'Remove one saved card from a shopping app, so buying takes a few more taps and a moment to think.', 'impulse buying tips'),
  U('fin-subs-audit', 'finance', '📆', 'Small monthly costs add up', [
    'A €4.99 monthly app is about €60 a year. Five of them is €300.',
    'Monthly prices feel small because we never see the yearly total.',
    'Multiplying every subscription by 12 once a year shows which ones are really worth it.',
  ], ['About how much is €7 a month over a year?', ['€70', '€84', '€120'], 1, '€7 × 12 = €84.'],
  ['You pay €5.99 for music, €8.99 for video and €2.99 for cloud storage each month. About how much is that a year?', ['€108', '€216', '€180', '€250'], 1, '€5.99 + €8.99 + €2.99 = €17.97 a month, × 12 ≈ €216 a year.'],
  'List all your subscriptions, multiply each by 12, and cancel the one you’d miss least.', 'subscription audit'),
  U('fin-savings-goal', 'finance', '🎯', 'Saving with a target', [
    'Saving “some money” rarely works. Saving for a named thing with a price and a date does.',
    'Divide the price by the months you have: a €600 laptop in 10 months is €60 a month.',
    'Keeping it in a separate pot stops it slowly leaking into everyday spending.',
  ], ['A €300 bike in 6 months. How much a month?', ['€30', '€50', '€60'], 1, '€300 ÷ 6 = €50 a month.'],
  ['You want €480 for a trip in 8 months, and you already have €80. How much do you need to save each month?', ['€60', '€50', '€40', '€70'], 1, 'You still need €400. €400 ÷ 8 months = €50 a month.'],
  'Give your next saving goal a name, a price and a date, and open a separate savings pot for it.', 'sinking fund savings goal'),
  /* ---------------------------------------------------------------- mind */
  U('psy-active-recall', 'psychology', '🧩', 'Remember more with less study', [
    'Re-reading feels like learning, but much of it fades fast.',
    'Active recall means closing the book and pulling the answer out of your memory: flashcards, practice tests, explaining aloud.',
    'Struggling a bit to remember is exactly what makes the memory stronger.',
  ], ['Which is active recall?', ['Re-reading your notes', 'Highlighting the book', 'Covering the answer and saying it from memory'], 2, 'Pulling the answer out of your own head is what strengthens the memory.'],
  ['You have 30 minutes before a test. Which plan uses the lesson best?', ['Read the chapter twice', 'Highlight the key sentences', 'Read once, then 20 minutes answering practice questions without notes', 'Copy the notes neatly'], 2, 'Answering from memory beats re-reading and highlighting. Even a short read plus self-testing wins.'],
  'After your next lesson or video, close it and write three things you remember before checking.', 'active recall study'),
  U('psy-implementation', 'psychology', '📍', '“When X, I will Y” plans', [
    'Goals like “exercise more” often fail because they don’t say when or where.',
    'An if-then plan does: “When I get home from school, I’ll do 10 push-ups before opening my phone.”',
    'Studies show people with this kind of plan are much more likely to follow through.',
  ], ['Which is an if-then plan?', ['“I’ll read more this year.”', '“After dinner, I’ll read 10 pages on the sofa.”', '“Reading is important.”'], 1, 'It names a moment (after dinner), a place and an action.'],
  ['Which plan has the best chance of working?', ['“I’ll be healthier.”', '“I’ll drink more water.”', '“When I sit down at my desk, I’ll fill my water bottle first.”', '“I really want to drink more water.”'], 2, 'A clear trigger (sitting at the desk) linked to one small action is what makes if-then plans work.'],
  'Write one “When ___, I will ___” sentence for a habit you want and put it where you’ll see it.', 'implementation intentions'),
  U('psy-reframe', 'psychology', '🔄', 'Nerves can be energy', [
    'Before a test or game, a fast heart and sweaty hands feel like fear, but they’re your body getting ready.',
    'Telling yourself “I’m excited” instead of “calm down” helps many people perform better.',
    'Slow breathing out (longer out than in) tells your body it’s safe.',
  ], ['What helps more before a big moment, according to the lesson?', ['Telling yourself to calm down', 'Calling the feeling excitement', 'Avoiding the moment'], 1, 'Nerves and excitement feel similar in the body. Calling it excitement turns it into energy.'],
  ['Your heart pounds before a presentation. Which reaction fits the lesson best?', ['“Something is wrong with me.”', '“I’m excited, my body is getting ready,” then breathe out slowly', '“I’ll skip it.”', '“I must stop feeling anything.”'], 1, 'Reframing the feeling plus a slow out-breath uses the energy instead of fighting it.'],
  'Before your next nervous moment, say “I’m excited” and breathe out slowly three times.', 'reappraisal anxiety excitement'),
  /* ---------------------------------------------------------------- science */
  U('sci-sleep-cycles', 'science', '🌙', 'Sleep comes in cycles', [
    'Sleep runs in cycles of about 90 minutes: light sleep, deep sleep and dream (REM) sleep.',
    'Waking in deep sleep makes you groggy; waking at the end of a cycle feels easier.',
    'A regular bedtime and wake time, even at weekends, makes waking up much easier.',
  ], ['About how long is one sleep cycle?', ['20 minutes', '90 minutes', '4 hours'], 1, 'Most cycles last around 90 minutes, repeating 4–6 times a night.'],
  ['Why can a 7.5-hour night feel better than an 8-hour one?', ['Shorter sleep is always better', 'You may wake at the end of a cycle instead of in deep sleep', 'Dreams stop after 7 hours', 'The body stops resting after 7.5 hours'], 1, '7.5 hours is five 90-minute cycles, so you may wake in light sleep. Cycles vary, so a steady schedule matters more.'],
  'Set the same wake-up time for every day this week, weekends included.', 'sleep cycles REM'),
  U('sci-nutrition', 'science', '🥗', 'What food is made of', [
    'Food gives three main things: carbohydrates (fast energy), protein (building and repair) and fat (stored energy, needed for cells).',
    'Fibre (from vegetables, fruit, beans and whole grains) keeps you full and feeds good gut bacteria.',
    'A simple plate: half vegetables or fruit, a quarter protein, a quarter carbs.',
  ], ['What is protein mostly for?', ['Fast energy', 'Building and repairing the body', 'Colour'], 1, 'Protein is what muscles and other tissues are built and repaired from.'],
  ['Which lunch best matches the simple plate from the lesson?', ['A big bowl of pasta only', 'Chicken, rice and a big salad', 'Chips and a soft drink', 'Two chocolate bars'], 1, 'Protein (chicken), carbs (rice) and plenty of vegetables in the right shares.'],
  'Look at your next meal and check: is about half of it vegetables or fruit?', 'balanced plate nutrition'),
  U('sci-placebo', 'science', '💊', 'The placebo effect', [
    'A placebo is a fake treatment, like a sugar pill, that can still make people feel better.',
    'Expecting to feel better changes how the brain handles things like pain.',
    'That’s why real medicine is tested against a placebo: it has to beat expectation alone.',
  ], ['Why are new medicines compared with a placebo?', ['To make tests cheaper', 'To prove they work better than expectation alone', 'Because placebos are dangerous'], 1, 'A medicine must beat a fake pill to show the effect is real.'],
  ['A new energy drink says “90% of users felt more focused!” What does the lesson suggest asking?', ['How many cans they sold', 'Was it compared with a drink that looked the same but had nothing active?', 'What colour the can is', 'Which celebrity drinks it'], 1, 'Without a placebo comparison, people may feel better just because they expect to.'],
  'Next time an ad says “users felt better”, ask: compared with what?', 'placebo controlled trial'),
  /* ---------------------------------------------------------------- history */
  U('his-eu', 'history', '🇪🇺', 'Why the EU was created', [
    'After two world wars, six countries began sharing coal and steel in 1951, so war between them would be almost impossible.',
    'It grew into the European Union, with free movement of people, goods and money.',
    'Lithuania joined the EU and NATO in 2004 and started using the euro in 2015.',
  ], ['When did Lithuania join the EU?', ['1990', '2004', '2015'], 1, 'Lithuania joined the EU (and NATO) in 2004. The euro came in 2015.'],
  ['What did the first step towards the EU in 1951 share?', ['Armies', 'Coal and steel', 'One currency', 'One government'], 1, 'Coal and steel were what wars were built with. Sharing them tied countries together.'],
  'Look up one thing the EU lets you do: study, work or travel in another member country without a visa.', 'history of the European Union'),
  U('his-writing', 'history', '📜', 'The invention of writing', [
    'Writing was invented around 5,200 years ago in Mesopotamia (today’s Iraq).',
    'The first writing was mostly records: how much grain or how many sheep someone owed.',
    'Writing let knowledge outlive the people who had it.',
  ], ['What was most early writing used for?', ['Poems', 'Records like grain and debts', 'Love letters'], 1, 'The first written signs mostly tracked goods and debts: early accounting.'],
  ['Why does the lesson say writing mattered so much?', ['It made people faster', 'Knowledge could outlast the people who had it', 'It replaced talking', 'It ended wars'], 1, 'Once written, ideas and records could pass to people far away and far in the future.'],
  'Write down one thing you learned this week, so future you still has it.', 'cuneiform Mesopotamia writing'),
  U('his-vaccine', 'history', '💉', 'The first vaccine', [
    'In 1796 Edward Jenner noticed milkmaids who caught mild cowpox didn’t get deadly smallpox.',
    'He tested it, and “vaccine” comes from the Latin word for cow, vacca.',
    'Smallpox, which killed hundreds of millions, was declared wiped out in 1980.',
  ], ['Which disease was wiped out thanks to vaccines?', ['The common cold', 'Smallpox', 'Flu'], 1, 'Smallpox was declared eradicated in 1980 after a worldwide vaccination effort.'],
  ['Where does the word “vaccine” come from?', ['A Greek word for health', 'The Latin word for cow', 'Jenner’s village', 'The Latin word for needle'], 1, 'Jenner used cowpox, and “vacca” is Latin for cow.'],
  'Ask an older relative which illnesses were common when they were young that you’ve never seen.', 'Edward Jenner smallpox'),
  /* ---------------------------------------------------------------- business */
  U('biz-unit-econ', 'business', '🧮', 'Know your numbers per sale', [
    'Before selling anything, work out what one sale costs you: materials, delivery, fees.',
    'The price minus that cost is what each sale really earns.',
    'If each sale loses money, selling more just loses more.',
  ], ['A bracelet costs €3 to make and sells for €5. What does each sale earn?', ['€5', '€2', '€8'], 1, '€5 price − €3 cost = €2 per sale.'],
  ['You sell T-shirts for €15. Each costs €9 to print, and the website takes €2 per sale. How much do 10 sales earn?', ['€150', '€60', '€40', '€90'], 2, 'Each sale earns €15 − €9 − €2 = €4. Ten sales = €40.'],
  'Pick something you could sell and write down its price, its cost per piece, and what’s left.', 'unit economics explained'),
  U('biz-reviews', 'business', '⭐', 'Why reviews matter so much', [
    'Most people check reviews before buying, and a few bad ones can scare customers off.',
    'How a business answers a bad review matters: a calm, helpful reply wins trust.',
    'Fake reviews are common, so look for detailed ones and check the worst reviews too.',
  ], ['What does the lesson say about bad reviews?', ['Delete them', 'A calm, helpful reply builds trust', 'Ignore them'], 1, 'Other customers read the reply. Calm and helpful shows you care.'],
  ['You’re choosing between two shops. Which is the most useful thing to read?', ['Only the 5-star reviews', 'The detailed 1–2 star reviews and how the shop replied', 'The number of photos', 'The shop’s own description'], 1, 'Bad reviews show what can go wrong, and the replies show how the shop treats people.'],
  'Before your next online purchase, read the three worst reviews first.', 'how to spot fake reviews'),
  U('biz-time-money', 'business', '⏱', 'Your hourly rate', [
    'Divide what you earn by the hours it took, including travel and prep, to get your real hourly rate.',
    'A €50 job that takes 6 hours pays less per hour than a €30 job that takes 2.',
    'Knowing your rate helps you choose which work, and which savings of time, are worth it.',
  ], ['€40 for 4 hours of work. Hourly rate?', ['€4', '€10', '€40'], 1, '€40 ÷ 4 hours = €10 an hour.'],
  ['Job A pays €60 for 5 hours plus 1 hour of travel. Job B pays €36 for 2 hours, no travel. Which pays more per hour?', ['Job A', 'Job B', 'The same', 'You can’t tell'], 1, 'A: €60 ÷ 6 h = €10/h. B: €36 ÷ 2 h = €18/h.'],
  'Work out your real hourly rate for the last money you earned, travel included.', 'calculate real hourly wage'),
  /* ---------------------------------------------------------------- tech */
  U('tech-scam-calls', 'tech', '📵', 'Phone and text scams', [
    'Scammers pretend to be a bank, the police, a delivery or a family member in trouble.',
    'They create panic (“your account is blocked”, “I lost my phone, send money”) so you act before thinking.',
    'Hang up and call back on a number you already know. Real banks never ask for codes or PINs.',
  ], ['A “bank” calls and asks for the code they just texted you. What should you do?', ['Read it out quickly', 'Hang up and call the bank’s real number', 'Text it back'], 1, 'Banks never ask for those codes. Hang up and check yourself.'],
  ['You get a text: “Hi Mum/Dad, new number, my phone broke, can you send €200 urgently?” What’s the safest move?', ['Send it, family comes first', 'Call your child on their old, known number first', 'Reply with your bank details', 'Ask them to send a photo'], 1, 'This is a common scam. Checking on a number you already know takes a minute and stops it.'],
  'Tell an older relative about the “new number, send money” scam today.', 'phone scam signs'),
  U('tech-screen-time', 'tech', '📊', 'Your screen time, honestly', [
    'Most phones track how many hours you spend on each app (Screen Time / Digital Wellbeing).',
    'People usually guess much lower than the real number.',
    'App limits and grey-scale mode make it easier to cut back without relying on willpower.',
  ], ['What do people usually get wrong about their screen time?', ['They guess too high', 'They guess too low', 'They guess exactly'], 1, 'Most people are surprised: the real number is higher than they think.'],
  ['You use social apps 3 hours a day. How many full days is that a year?', ['About 15', 'About 45', 'About 90', 'About 5'], 1, '3 h × 365 = 1,095 hours ≈ 45 full days.'],
  'Open your phone’s screen time page and set a daily limit on your most-used app.', 'screen time digital wellbeing'),
  U('tech-ai-use', 'tech', '🤖', 'Using AI well', [
    'AI is great for explaining, brainstorming, practice questions and feedback on your own drafts.',
    'Clear prompts work best: say who it’s for, what you want and the format.',
    'It can be wrong, and handing in AI work as your own is cheating at school. Use it to learn, not to skip learning.',
  ], ['Which is a good way to use AI for school?', ['Copy its essay and hand it in', 'Ask it to quiz you on a topic', 'Never check what it says'], 1, 'Quizzing yourself with AI helps you learn. Copying skips the learning and breaks school rules.'],
  ['Which prompt will probably give the most useful answer?', ['“Photosynthesis”', '“Explain photosynthesis to a 14-year-old in 5 bullet points, then ask me 3 questions”', '“Tell me stuff”', '“Is photosynthesis good?”'], 1, 'It says who it’s for, the format and what you want next.'],
  'Ask an AI to quiz you with 5 questions on something you studied this week.', 'how to write good AI prompts'),
  /* ---------------------------------------------------------------- world */
  U('wld-water-use', 'world', '🚿', 'Hidden water', [
    'A 10-minute shower uses about 100 litres of water.',
    'Making food and things takes far more: about 2,700 litres of water for one cotton T-shirt.',
    'Wasting less food and buying fewer, longer-lasting things saves the most water.',
  ], ['About how much water goes into one cotton T-shirt?', ['27 litres', '270 litres', '2,700 litres'], 2, 'Growing the cotton takes a lot of water: about 2,700 litres for one shirt.'],
  ['Which saves the most water, according to the lesson?', ['Turning off the tap while brushing once', 'Buying fewer clothes that last longer', 'Using a smaller glass', 'Showering at night'], 1, 'Most of our water use is hidden in things we buy, so buying less and keeping it longer saves the most.'],
  'Take a 5-minute shower today. Use a song as the timer.', 'water footprint t-shirt'),
  U('wld-food-waste', 'world', '🍎', 'Best before vs use by', [
    '“Use by” is about safety: don’t eat it after that date (meat, fish, dairy).',
    '“Best before” is about quality: it’s usually fine after, if it looks, smells and tastes OK.',
    'About a third of all food produced is lost or wasted, much of it at home.',
  ], ['Yoghurt says “best before” yesterday and looks and smells fine. What does the lesson say?', ['Throw it away', 'It’s usually still fine to eat', 'Freeze it first'], 1, '“Best before” is about quality, not safety.'],
  ['Which label means you should NOT eat it after the date?', ['Best before', 'Use by', 'Display until', 'Packed on'], 1, '“Use by” is the safety date. The others are about quality or shop stock.'],
  'Check your fridge: eat the thing with the nearest date first today.', 'best before vs use by'),
  U('wld-cities', 'world', '🏙', 'Most people live in cities', [
    'Today more than half of all people live in cities; around 1950 it was under a third.',
    'Cities offer more jobs and services, which is why people move there.',
    'Tokyo’s metro area has about 37 million people, more than ten times Lithuania’s population.',
  ], ['About what share of people live in cities today?', ['A quarter', 'More than half', 'Nine in ten'], 1, 'Over half of the world now lives in cities, and the share keeps growing.'],
  ['About how many Lithuanias would fit in Tokyo’s metro area by population?', ['2', '5', 'More than 10', '100'], 2, 'About 37 million vs about 2.9 million: more than ten times.'],
  'Find out how many people live in your town or city, and how that compares with 50 years ago.', 'urbanization statistics'),
  /* ---------------------------------------------------------------- skills */
  U('sk-recovery-position', 'skills', '🩹', 'The recovery position', [
    'If someone is unconscious but breathing, roll them onto their side so they don’t choke.',
    'Bend the top leg forward to stop them rolling, and tilt the head back a little to keep the airway open.',
    'Call 112 and stay with them, checking their breathing until help arrives.',
  ], ['Someone is unconscious but breathing. What do you do?', ['Sit them up', 'Put them on their side and call 112', 'Give them water'], 1, 'On the side keeps the airway clear. Then get help.'],
  ['Why does the recovery position use the side, not the back?', ['It’s more comfortable', 'If they vomit, it drains out instead of blocking the airway', 'It warms them up', 'It helps them wake up'], 1, 'On their back, vomit or the tongue can block breathing. On the side it can’t.'],
  'Watch a 2-minute recovery position video and practise it on a family member.', 'recovery position first aid'),
  U('sk-cv', 'skills', '📄', 'Your first CV', [
    'A CV is one page: name and contacts, a short line about you, experience, skills and education.',
    'No job yet? Use school projects, volunteering, clubs, sport and things you’ve made.',
    'Use action words with results: “organised a school fair that raised €400” beats “helped at the fair”.',
  ], ['How long should a first CV be?', ['One page', 'Three pages', 'As long as possible'], 0, 'One clear page is easiest to read in the few seconds it gets.'],
  ['Which CV line is strongest?', ['“Helped with the school fair.”', '“Organised a school fair with 6 friends that raised €400.”', '“I am hard working.”', '“Was at the school fair.”'], 1, 'It shows what you did, with whom and the result, in numbers.'],
  'Write one CV line about something you did, with an action word and a result.', 'first CV no experience'),
  U('sk-time-block', 'skills', '🗓', 'Time blocking', [
    'Time blocking means giving each task its own slot in your calendar, not just a to-do list.',
    'Big focus jobs go in your best hours; small jobs get batched together.',
    'Leave gaps: things take longer than planned, and a block with room is a block you keep.',
  ], ['What is time blocking?', ['A long to-do list', 'Giving tasks their own time slots', 'Doing everything at once'], 1, 'Each task gets a slot, so you know when it will happen.'],
  ['Which plan follows the lesson best?', ['All tasks from 9 to 5 with no breaks', 'Essay 9–10:30, emails batched 13:00–13:30, a free 30 minutes after lunch', 'Do whatever comes up', 'Emails first, all day'], 1, 'The hard task in a good hour, small ones batched, and a gap for things running over.'],
  'Block tomorrow’s most important task in your calendar, with a start and end time.', 'time blocking method'),
];

export const DISCOVER_USEFUL: DiscoverQuest[] = USEFUL.map((u) => u.quest);
export const HARD_USEFUL: Record<string, HardQuestion> = Object.fromEntries(USEFUL.map((u) => [u.quest.id, u.hard]));
export const USE_USEFUL: Record<string, string> = Object.fromEntries(USEFUL.map((u) => [u.quest.id, u.use]));
