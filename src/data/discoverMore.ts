import type { DiscoverCat, DiscoverQuest } from './discover';

/**
 * More Discover ("wild card") quests, 2026-12-02. Jonas loved the learn-something wild cards and
 * asked for many more, so this roughly doubles the pool and adds a Skills category (practical
 * things you can use for life: first aid, cooking, money talks, how to learn).
 *
 * Same writing rules as discover.ts: plain words, three short points, one question, facts that
 * are well established. Kept in its own file so discover.ts stays readable.
 */

const L = (
  id: string,
  cat: DiscoverCat,
  icon: string,
  title: string,
  points: string[],
  q: string,
  options: [string, string, string],
  answer: 0 | 1 | 2,
  why: string,
  deeper?: string,
  minutes = 3,
): DiscoverQuest => ({ id, cat, icon, title, what: 'Read the three points, then answer one quick question.', minutes, learn: { points, q, options, answer, why, deeper } });

const A = (id: string, cat: DiscoverCat, icon: string, title: string, what: string, minutes: number, photo = false): DiscoverQuest => ({ id, cat, icon, title, what, minutes, photo: photo || undefined });

export const DISCOVER_MORE: DiscoverQuest[] = [
  /* ---------------------------------------------------------------- science & sport physics */
  L('sci-trajectory', 'science', '🏀', 'High vs low throws: the 45° rule', [
    'Anything you throw follows a curve called a trajectory (a parabola): up, slowing, then down.',
    'Gravity pulls it down the whole time, while its sideways speed stays almost the same.',
    'With no air, 45° goes furthest. A high arc stays up longer; a low, flat one arrives faster.',
  ], 'Ignoring air, which launch angle throws a ball the furthest?', ['20°', '45°', '80°'], 1, 'At 45° the up speed and the forward speed are balanced, so you get the most distance.', 'projectile motion 45 degrees'),
  L('sci-arc-shot', 'science', '🎯', 'Why shooters use a high arc', [
    'A ball coming down steeply “sees” more of the hoop opening than one coming in flat.',
    'That gives a bigger margin for error, so a higher arc forgives small mistakes.',
    'Too high costs accuracy, though: the ball travels further and small aim errors grow.',
  ], 'Why does a higher arc help a basketball shot?', ['The ball is faster', 'The hoop looks bigger from above', 'It bounces less'], 1, 'A steeper fall means a bigger target, so near-misses still go in.', 'basketball shot arc physics'),
  L('sci-spin', 'science', '⚽', 'How spin makes a ball curve', [
    'A spinning ball drags air around with it, faster on one side than the other.',
    'That pushes the ball sideways toward the faster-moving side. It’s called the Magnus effect.',
    'It’s why free kicks bend, tennis topspin dips, and table tennis balls swerve.',
  ], 'What makes a free kick bend in the air?', ['Wind only', 'Spin pushing on the air', 'The ball’s weight'], 1, 'Spin creates uneven air flow, which pushes the ball sideways: the Magnus effect.', 'Magnus effect football'),
  L('sci-newton3', 'science', '🚀', 'Every push has a push back', [
    'Newton’s third law: when you push on something, it pushes back on you just as hard.',
    'You walk by pushing the ground backwards; the ground pushes you forwards.',
    'Rockets push gas out the back, so the gas pushes the rocket up.',
  ], 'How does a rocket move in space with nothing to push against?', ['It pushes its own gas out', 'It pushes on stars', 'Solar wind'], 0, 'Throwing gas backwards pushes the rocket forwards.', 'Newton third law examples'),
  L('sci-friction', 'science', '👟', 'Friction: the grip that lets you move', [
    'Friction is the force that stops two surfaces sliding easily over each other.',
    'Shoes, tyres and brakes all need it. On ice there’s very little, so you slip.',
    'It turns movement into heat, which is why rubbing your hands warms them.',
  ], 'Why is it hard to walk on ice?', ['Too much friction', 'Too little friction', 'Ice is magnetic'], 1, 'Very low friction means your shoe can’t push against the ground.', 'friction explained'),
  L('sci-sound', 'science', '🔊', 'How sound travels', [
    'Sound is a wave of squeezed and stretched air that hits your eardrum.',
    'It travels about 343 metres a second in air, much faster in water and steel.',
    'In space there’s no air, so there’s no sound at all.',
  ], 'Lightning flashes and you hear thunder 3 seconds later. About how far away was it?', ['100 m', '1 km', '10 km'], 1, 'Sound covers about 343 m a second, so 3 seconds is roughly 1 km.', 'speed of sound thunder distance'),
  L('sci-atoms', 'science', '⚛', 'Atoms are mostly empty', [
    'Everything is made of atoms: a tiny heavy centre (nucleus) with electrons around it.',
    'If an atom were a football stadium, the nucleus would be a pea in the middle.',
    'Things feel solid because electrons push other electrons away.',
  ], 'What is most of an atom made of?', ['Empty space', 'Solid metal', 'Water'], 0, 'The nucleus is tiny; the rest is mostly space where electrons move.', 'how empty is an atom'),
  L('sci-moon-tides', 'science', '🌊', 'Why the sea has tides', [
    'The Moon’s gravity pulls on Earth’s oceans, making a bulge of water.',
    'Earth spins through these bulges, so most coasts get two high tides a day.',
    'When Sun and Moon line up (new and full moon), tides are biggest.',
  ], 'What mainly causes tides?', ['Wind', 'The Moon’s gravity', 'Whales'], 1, 'The Moon pulls the oceans; the Sun helps a little.', 'why are there tides'),
  L('sci-vaccines', 'science', '💉', 'How vaccines train your body', [
    'A vaccine shows your immune system a harmless piece or copy of a germ.',
    'Your body learns to recognise it and makes memory cells.',
    'If the real germ shows up later, your body fights it faster and harder.',
  ], 'What does a vaccine mainly do?', ['Kill all germs in your body', 'Train your immune system', 'Replace your blood'], 1, 'It’s practice for your immune system, so it’s ready for the real thing.', 'how vaccines work'),
  L('sci-rainbow', 'science', '🌈', 'How rainbows form', [
    'Sunlight is a mix of all colours.',
    'Raindrops bend light, and each colour bends a slightly different amount, so they split.',
    'You see a rainbow with the Sun behind you and rain in front of you.',
  ], 'Where is the Sun when you see a rainbow?', ['In front of you', 'Behind you', 'Straight above'], 1, 'Light goes into the drops and bounces back toward you.', 'how rainbows form'),
  L('sci-lightning', 'science', '⚡', 'What lightning is', [
    'Inside storm clouds, ice bits crash together and build up electric charge.',
    'When the charge gets big enough, it jumps as a giant spark: lightning.',
    'It heats the air hotter than the Sun’s surface, and that blast of air is thunder.',
  ], 'What is thunder?', ['Clouds bumping', 'Air blasted by lightning’s heat', 'Rain hitting the ground'], 1, 'Lightning heats air so fast it explodes outward with a boom.', 'what causes thunder'),
  L('sci-earth-core', 'science', '🌍', 'What’s inside the Earth', [
    'Earth has layers: a thin crust, a thick hot mantle, and a metal core.',
    'The core is mostly iron and nickel and about as hot as the Sun’s surface.',
    'Moving liquid iron in the outer core makes Earth’s magnetic field, which protects us.',
  ], 'What is Earth’s core mostly made of?', ['Rock and water', 'Iron and nickel', 'Gold'], 1, 'Mostly iron, with some nickel.', 'layers of the earth'),
  L('sci-sleep-why', 'science', '😴', 'What sleep does for your body', [
    'During deep sleep your body repairs muscle and releases growth hormone.',
    'Your brain also clears out waste that builds up while you’re awake.',
    'Teens need about 8–10 hours; less makes focus, mood and sport worse.',
  ], 'Roughly how much sleep do teenagers need?', ['5–6 hours', '8–10 hours', '12–14 hours'], 1, 'Most teens need 8–10 hours a night.', 'how much sleep do teenagers need'),
  L('sci-sugar', 'science', '🍬', 'What sugar does to your energy', [
    'Sugary food raises blood sugar fast, so you feel a quick burst of energy.',
    'Your body then releases insulin to bring it down, and you can feel tired after.',
    'Food with fibre and protein releases energy slowly, so it lasts longer.',
  ], 'Which keeps your energy steady longer?', ['A can of soda', 'Oats with nuts', 'A candy bar'], 1, 'Fibre and protein slow down how fast the energy arrives.', 'blood sugar spike crash'),
  L('sci-stars', 'science', '✨', 'Stars are other suns', [
    'Every star you see at night is a sun, many far bigger than ours.',
    'The nearest one after the Sun is over 4 light-years away.',
    'Atoms in your body, like carbon and iron, were made inside old stars.',
  ], 'What were the iron atoms in your blood made in?', ['A factory', 'Old stars', 'The ocean'], 1, 'Heavier atoms are forged in stars and spread when they die.', 'we are made of star stuff'),
  L('sci-hydration', 'science', '💧', 'Why water matters for your brain', [
    'Your body is about 60% water.',
    'Losing just 1–2% of it can make you tired, moody and slower to think.',
    'Thirst often shows up late, so sipping during the day helps.',
  ], 'About how much of your body is water?', ['20%', '60%', '95%'], 1, 'Roughly 60% for adults.', 'dehydration and concentration'),

  /* ---------------------------------------------------------------- money & investing */
  L('fin-stocks', 'finance', '📃', 'What a share (stock) is', [
    'A share is a tiny piece of ownership in a company.',
    'If the company grows and earns more, the share is usually worth more over time.',
    'Some companies also pay part of their profit to shareholders: a dividend.',
  ], 'If you own one share of a company, you…', ['Lent it money', 'Own a tiny piece of it', 'Work there'], 1, 'Shares are ownership; bonds are loans.', 'what is a stock'),
  L('fin-bonds', 'finance', '📜', 'What a bond is', [
    'A bond is a loan you give to a government or company.',
    'They pay you interest and give the money back at an agreed date.',
    'Bonds usually grow slower than shares but swing up and down less.',
  ], 'Buying a bond means you…', ['Lend money and get interest', 'Own part of the company', 'Get free products'], 0, 'A bond is a loan with interest.', 'stocks vs bonds'),
  L('fin-risk', 'finance', '🎢', 'Risk and reward go together', [
    'Investments that can grow a lot can also drop a lot. That swinging is called volatility.',
    'Safe options like savings accounts grow slowly but rarely lose money.',
    'Anything promising big returns with “no risk” is almost always a scam.',
  ], 'Someone promises 30% a month, guaranteed, no risk. It’s most likely…', ['A great deal', 'A scam', 'A savings account'], 1, 'High returns always come with high risk. “Guaranteed” plus huge is a red flag.', 'ponzi scheme warning signs'),
  L('fin-fees', 'finance', '🪙', 'Small fees, big difference', [
    'Investment funds charge a yearly fee, like 0.2% or 2% of your money.',
    '2% sounds tiny, but over 30 years it can eat over a third of what you would have had.',
    'Low-fee index funds leave more of the growth for you.',
  ], 'Over 30 years, which fee costs you most?', ['0.1% a year', '0.5% a year', '2% a year'], 2, 'Fees compound too, just against you.', 'investment fees over time'),
  L('fin-pay-yourself', 'finance', '🐷', 'Pay yourself first', [
    'When money comes in, move a set amount to savings first, before spending anything.',
    'If you wait to save “what’s left”, there’s usually nothing left.',
    'Making it automatic means you don’t need willpower every month.',
  ], 'What does “pay yourself first” mean?', ['Buy yourself a treat first', 'Save first, then spend the rest', 'Ask for a raise'], 1, 'Savings come out first, spending gets what remains.', 'pay yourself first'),
  L('fin-needs-wants', 'finance', '🛒', 'Needs vs wants', [
    'Needs keep you alive and working: food, a place to live, basic clothes, transport.',
    'Wants make life nicer: new games, brand trainers, eating out.',
    'Wants aren’t bad. Just know which is which before you spend.',
  ], 'Which is a want, not a need?', ['A winter coat when you have none', 'The newest phone when yours works', 'Bus fare to school'], 1, 'A working phone already does the job; the new one is a want.', 'needs vs wants'),
  L('fin-income-types', 'finance', '💼', 'Active vs passive income', [
    'Active income needs your time: an hour of work gives an hour of pay.',
    'Passive income keeps coming with little extra time: dividends, rent, an app or e-book that sells.',
    'Most passive income starts with active work or saved money first.',
  ], 'Which is closest to passive income?', ['Babysitting', 'Dividends from shares you own', 'A paper round'], 1, 'Once you own the shares, they can pay without more hours from you.', 'active vs passive income'),
  L('fin-net-worth', 'finance', '⚖', 'What net worth means', [
    'Net worth = everything you own minus everything you owe.',
    'Someone with a big house and a bigger loan can have a lower net worth than a saver.',
    'It’s a better score of wealth than income or how rich someone looks.',
  ], 'You have €500 saved and owe a friend €200. Your net worth?', ['€700', '€300', '€500'], 1, '€500 owned minus €200 owed = €300.', 'how to calculate net worth'),
  L('fin-bnpl', 'finance', '⏳', 'Buy now, pay later traps', [
    'Pay-later apps split a purchase into small payments, so it feels cheaper than it is.',
    'Missed payments can bring fees and hurt your credit record.',
    'If you can’t afford it now, splitting it doesn’t make it affordable.',
  ], 'Why can pay-later be risky?', ['It always costs double', 'It makes things feel cheaper and fees hit if you miss', 'Shops lose money'], 1, 'Small payments hide the total, and late fees add up.', 'buy now pay later risks'),
  L('fin-bank-interest', 'finance', '🏦', 'Why banks pay you interest', [
    'When you save at a bank, the bank lends that money to other people.',
    'Borrowers pay the bank interest; the bank passes a smaller share to you.',
    'That difference is a big part of how banks make money.',
  ], 'Why does a bank pay you interest on savings?', ['It’s a gift', 'It lends your money out for more', 'The law says to'], 1, 'They lend it at a higher rate and keep the difference.', 'how banks make money'),
  L('fin-price-per', 'finance', '🔎', 'Compare price per unit', [
    'Shops show a unit price, like € per kg or per litre, in small print on the shelf label.',
    'The big pack isn’t always cheaper per unit, especially with offers.',
    'Comparing unit prices can save a lot over a year of shopping.',
  ], 'Pack A: 500 g for €2. Pack B: 1 kg for €4.50. Which is cheaper per kg?', ['A', 'B', 'Same'], 0, 'A is €4 per kg, B is €4.50 per kg.', 'unit price comparison'),
  L('fin-crypto', 'finance', '🪙', 'Crypto: what to know first', [
    'Cryptocurrencies are digital coins tracked on a shared public ledger (a blockchain).',
    'Prices can swing 50% or more in months, up or down.',
    'Never put in money you can’t afford to lose, and ignore anyone promising sure profits.',
  ], 'What’s the safest rule for crypto?', ['Borrow to buy more', 'Only risk what you can afford to lose', 'Follow influencers'], 1, 'It is very volatile, so only use money you could lose.', 'cryptocurrency risks beginners'),
  L('fin-goal-math', 'finance', '🧮', 'Turn a goal into a monthly number', [
    'Pick the price and the date: say €600 for a bike in 12 months.',
    'Divide: €600 ÷ 12 = €50 a month, or about €12 a week.',
    'A small weekly number feels doable and is easy to track.',
  ], 'You want €240 in 6 months. How much a month?', ['€24', '€40', '€60'], 1, '€240 ÷ 6 = €40.', 'savings goal calculator'),
  L('fin-first-job', 'finance', '🧑‍💼', 'Your first payslip', [
    'Gross pay is before tax; net pay is what lands in your account.',
    'Taxes and social contributions pay for things like roads, schools and pensions.',
    'Check every payslip: hours, rate and deductions. Mistakes happen.',
  ], 'Which number on a payslip is the money you actually get?', ['Gross', 'Net', 'Tax'], 1, 'Net pay is after deductions.', 'how to read a payslip'),

  /* ---------------------------------------------------------------- history */
  L('his-rome', 'history', '🏛', 'How Rome ran a huge empire', [
    'At its peak, the Roman Empire stretched from Britain to the Middle East.',
    'Roads, a shared law and a professional army held it together.',
    'Many European languages, like Italian, Spanish and French, grew from Latin.',
  ], 'Which language did Spanish and French grow from?', ['Greek', 'Latin', 'German'], 1, 'They’re “Romance” languages, from the Romans’ Latin.', 'Roman roads empire'),
  L('his-vikings', 'history', '⛵', 'Vikings were also traders', [
    'Vikings came from Scandinavia around the years 800–1050.',
    'Besides raiding, they traded furs, amber and silver as far as Baghdad.',
    'They reached North America about 500 years before Columbus.',
  ], 'Who reached North America around the year 1000?', ['Romans', 'Vikings', 'Egyptians'], 1, 'Norse sailors settled briefly in Newfoundland.', 'L Anse aux Meadows'),
  L('his-grand-duchy', 'history', '🛡', 'The Grand Duchy of Lithuania', [
    'In the 1300s–1400s, Lithuania was one of the largest countries in Europe.',
    'It stretched from the Baltic Sea almost to the Black Sea.',
    'Grand Duke Vytautas led it at its biggest, and it later joined with Poland.',
  ], 'Which sea did the Grand Duchy nearly reach in the south?', ['The Black Sea', 'The Red Sea', 'The North Sea'], 0, 'From the Baltic almost to the Black Sea.', 'Grand Duchy of Lithuania Vytautas'),
  L('his-silk-road', 'history', '🐫', 'The Silk Road', [
    'The Silk Road was a web of trade routes linking China to the Middle East and Europe.',
    'Silk, spices, paper and ideas travelled along it for over 1,500 years.',
    'Diseases travelled too: it helped spread the Black Death.',
  ], 'Besides goods, what else moved along the Silk Road?', ['Nothing else', 'Ideas and diseases', 'Only soldiers'], 1, 'Religions, inventions and illnesses all travelled with traders.', 'Silk Road history'),
  L('his-black-death', 'history', '🐀', 'The Black Death', [
    'In the 1340s, a plague killed about a third of Europe’s people.',
    'It was spread by fleas on rats and by people.',
    'With fewer workers left, survivors could demand better pay, which changed society.',
  ], 'What happened to wages after the plague?', ['They went up', 'They went down', 'Money was banned'], 0, 'Fewer workers meant each worker was worth more.', 'Black Death effects on wages'),
  L('his-wright', 'history', '✈', 'The first powered flight', [
    'In 1903, the Wright brothers flew the first powered, controlled aeroplane.',
    'The first flight lasted 12 seconds and went 37 metres.',
    'They ran a bicycle shop, and tested ideas with their own wind tunnel.',
  ], 'How long was the first powered flight?', ['12 seconds', '12 minutes', '2 hours'], 0, 'Just 12 seconds. 66 years later, people walked on the Moon.', 'Wright brothers first flight'),
  L('his-edison', 'history', '💡', 'The light bulb was a team effort', [
    'Many inventors worked on electric light before Thomas Edison.',
    'Edison’s team tested thousands of materials to find a filament that lasted.',
    'His real breakthrough was a whole system: bulbs, wires and power stations.',
  ], 'What made Edison’s work stand out?', ['He invented electricity', 'He built a whole working system', 'He worked alone'], 1, 'Selling light needed power plants and wiring, not just a bulb.', 'Edison electric system'),
  L('his-exploration', 'history', '🧭', 'The Age of Exploration', [
    'In the 1400s–1500s, European ships sailed to Africa, Asia and the Americas.',
    'Better ships, the compass and the search for spice trade routes drove it.',
    'It connected the world, but also brought conquest and slavery.',
  ], 'What were many explorers searching for?', ['Gold medals', 'Trade routes to spices', 'New sports'], 1, 'Spices were worth a fortune in Europe.', 'Age of Discovery'),
  L('his-ww2-codes', 'history', '🔐', 'Breaking the Enigma code', [
    'In World War II, Germany used the Enigma machine to send secret messages.',
    'A team at Bletchley Park in Britain, including Alan Turing, cracked it.',
    'Their machines were early steps toward modern computers.',
  ], 'Alan Turing is famous for helping…', ['Invent the phone', 'Break the Enigma code', 'Build the pyramids'], 1, 'And his ideas shaped computer science.', 'Alan Turing Enigma'),
  L('his-olympics', 'history', '🏅', 'Where the Olympics came from', [
    'The ancient Olympics started in Greece around 776 BC in honour of Zeus.',
    'Events included running, wrestling and chariot racing.',
    'The modern Games restarted in Athens in 1896.',
  ], 'When did the modern Olympics begin?', ['776 BC', '1896', '1960'], 1, 'Athens, 1896.', 'history of the Olympics'),
  L('his-independence', 'history', '🇱🇹', 'Lithuania’s two independence days', [
    'On 16 February 1918, Lithuania declared itself an independent state.',
    'After decades under Soviet rule, it restored independence on 11 March 1990.',
    'It was the first Soviet republic to declare independence.',
  ], 'What happened on 11 March 1990?', ['Lithuania joined the EU', 'Lithuania restored independence', 'The euro came in'], 1, 'It was the first Soviet republic to break away.', 'Lithuania 11 March 1990'),
  L('his-ford', 'history', '🚗', 'The assembly line', [
    'In 1913, Henry Ford started moving car parts past workers on a line.',
    'Making a car dropped from about 12 hours to about 1.5 hours.',
    'Cars got cheap enough that ordinary workers could buy them.',
  ], 'What did the assembly line mainly do?', ['Made cars much faster and cheaper', 'Made cars electric', 'Made cars bigger'], 0, 'Speed brought the price down for everyone.', 'Ford assembly line 1913'),

  /* ---------------------------------------------------------------- mind */
  L('psy-sunk', 'psychology', '🕳', 'The sunk cost trap', [
    'Sunk costs are time or money already spent that you can’t get back.',
    'We keep going with bad choices “because we already paid”, like finishing a boring film.',
    'Better question: “Knowing what I know now, would I start this today?”',
  ], 'You paid for a game you hate. What’s the smart move?', ['Keep playing to get your money’s worth', 'Stop: the money is gone either way', 'Buy the sequel'], 1, 'The money is spent whatever you do; only your time is still yours to save.', 'sunk cost fallacy'),
  L('psy-2min', 'psychology', '⏱', 'The two-minute rule', [
    'If a task takes under two minutes, do it now instead of writing it down.',
    'For big habits, start with a two-minute version: “read one page”, “put on running shoes”.',
    'Starting is the hardest part; once you start, you often keep going.',
  ], 'A two-minute version of “run 5 km” could be…', ['Buy expensive shoes', 'Put on your running shoes and step outside', 'Watch a running video'], 1, 'Make starting tiny, and the rest often follows.', 'two minute rule habits'),
  L('psy-social-proof', 'psychology', '👥', 'Social proof', [
    'When we’re unsure, we copy what other people do.',
    'That’s why shops show “bestseller” and apps show how many people use them.',
    'Useful sometimes, but crowds can be wrong. Ask: “Do I actually want this?”',
  ], 'A sign says “10,000 people bought this today”. That’s using…', ['Social proof', 'Inflation', 'Gravity'], 0, 'It nudges you to follow the crowd.', 'social proof psychology'),
  L('psy-scarcity', 'psychology', '⏰', 'Fake urgency', [
    '“Only 2 left!” and countdown timers make things feel more valuable.',
    'That feeling is called scarcity, and it rushes your decisions.',
    'If a deal is good, it’s usually still good after 24 hours of thinking.',
  ], 'A shop timer says “offer ends in 5 minutes”. Best move?', ['Buy immediately', 'Slow down and decide if you need it', 'Buy two'], 1, 'Urgency is a sales tool; your plan beats their timer.', 'scarcity marketing tactics'),
  L('psy-stress', 'psychology', '🫁', 'Calm down with your breath', [
    'Stress speeds up your heart and breathing.',
    'Slow breathing, especially long breaths out, tells your body it’s safe.',
    'Try 4 seconds in, 6 seconds out, for one minute.',
  ], 'Which part of a breath calms you most?', ['A long breath out', 'Holding your breath', 'Fast short breaths'], 0, 'Long exhales slow your heart rate.', 'physiological sigh breathing'),
  L('psy-comparison', 'psychology', '📱', 'Comparing yourself online', [
    'Social media shows other people’s best moments, edited and picked.',
    'Comparing your normal day to their highlights makes you feel worse.',
    'Better: compare yourself to who you were a month ago.',
  ], 'Who’s the fairest person to compare yourself to?', ['An influencer', 'Yourself last month', 'A celebrity'], 1, 'Same starting point, real progress.', 'social comparison theory'),
  L('psy-rest', 'psychology', '🔋', 'Breaks make you better', [
    'Your focus drops after long stretches without a break.',
    'Short breaks with movement or looking far away help you reset.',
    'Athletes improve during recovery, not only during training.',
  ], 'When do muscles actually get stronger?', ['During the workout', 'During rest after it', 'Only at night'], 1, 'Training is the signal; rest is when the body rebuilds.', 'importance of rest days'),
  L('psy-fear-fail', 'psychology', '🧗', 'Fear of failing', [
    'The brain treats embarrassment a bit like danger, so trying new things feels scary.',
    'Most people are thinking about themselves, not your mistakes.',
    'Every expert has failed more times than a beginner has even tried.',
  ], 'What do experts usually have more of than beginners?', ['Luck', 'Failed attempts', 'Free time'], 1, 'Skill comes from many tries, many of them failures.', 'fear of failure tips'),

  /* ---------------------------------------------------------------- business */
  L('biz-side-hustle', 'business', '🧰', 'Ideas for a first side hustle', [
    'Start with what people around you already pay for: pet sitting, tutoring, washing cars.',
    'Selling a service needs almost no money to start, just time and reliability.',
    'Being on time and doing what you promised beats being the cheapest.',
  ], 'What matters most for a small service business?', ['A fancy logo', 'Being reliable', 'The lowest price'], 1, 'Happy customers come back and tell friends.', 'side hustle ideas for teens'),
  L('biz-pricing', 'business', '🏷', 'How to set a price', [
    'Your price must cover your costs, including your time.',
    'Look at what others charge for something similar.',
    'Customers pay for value: if you save them time or stress, you can charge more.',
  ], 'You make bracelets: €2 of materials and 30 minutes each. Which price makes sense?', ['€2', '€6', '€0.50'], 1, '€2 only covers materials; your time needs paying too.', 'how to price a product'),
  L('biz-feedback', 'business', '📣', 'Listen to customers', [
    'The fastest way to improve a product is to ask people who use it.',
    'Watch what they do, not just what they say they’d do.',
    'One complaint is often a signal from many people who didn’t speak up.',
  ], 'A customer complains about something. It often means…', ['Ignore it', 'Others feel the same', 'They’re lying'], 1, 'Most unhappy customers just leave silently.', 'customer feedback'),
  L('biz-mvp', 'business', '🧪', 'Test an idea small first', [
    'Before building something big, make the simplest version that people can try.',
    'This is called a minimum viable product (MVP).',
    'If nobody wants the small version, you saved months of work.',
  ], 'What is an MVP?', ['The best player', 'The simplest version to test an idea', 'A big launch'], 1, 'Minimum viable product: learn fast and cheap.', 'minimum viable product examples'),
  L('biz-network', 'business', '🤝', 'Why your network matters', [
    'Many jobs and deals come through people you know, not only applications.',
    'Being helpful and keeping in touch builds trust over years.',
    'You don’t need to be fake: just be curious about what others do.',
  ], 'Best way to build a network?', ['Ask strangers for jobs', 'Be helpful and curious over time', 'Collect followers'], 1, 'Trust grows slowly through real help.', 'networking for beginners'),
  L('biz-economies', 'business', '🏭', 'Why big companies can be cheaper', [
    'Making more of something usually lowers the cost of each one.',
    'Machines, bulk buying and know-how get spread over more products.',
    'This is called economies of scale.',
  ], 'Why can a giant bakery sell cheaper bread?', ['Its bread is worse', 'Costs are spread over lots of loaves', 'It doesn’t pay staff'], 1, 'Economies of scale.', 'economies of scale'),
  L('biz-competition', 'business', '🥊', 'Why competition helps buyers', [
    'When many shops sell the same thing, they fight on price and quality.',
    'One company with no competitors (a monopoly) can charge more and improve less.',
    'That’s why many countries have laws against monopolies.',
  ], 'What usually happens with no competition?', ['Prices drop', 'Prices rise and quality stalls', 'Nothing changes'], 1, 'No rivals means less pressure to be better.', 'monopoly vs competition'),
  L('biz-goal-pitch', 'business', '🎤', 'Pitch an idea in 30 seconds', [
    'Say the problem, who has it, and your solution, in that order.',
    'Use a simple example instead of big words.',
    'End with what you need: a customer, feedback, or help.',
  ], 'What should a pitch start with?', ['Your life story', 'The problem', 'The price'], 1, 'People care about the problem first.', 'elevator pitch structure'),

  /* ---------------------------------------------------------------- tech */
  L('tech-passwords', 'tech', '🔑', 'Strong passwords made easy', [
    'Long beats clever: four random words is stronger than “P@ss1”.',
    'Never reuse a password; one leak would open everything.',
    'A password manager remembers them so you don’t have to.',
  ], 'Which password is strongest?', ['Jonas2010', 'P@ss1!', 'river-pencil-cloud-tiger'], 2, 'Length makes it much harder to guess.', 'passphrase vs password'),
  L('tech-2fa', 'tech', '📲', 'Two-factor login', [
    'Two-factor (2FA) means logging in needs your password AND a second thing, like a code.',
    'Even if someone steals your password, they still can’t get in.',
    'Never share 2FA codes with anyone, even if they say they’re support.',
  ], 'Someone “from support” asks for your login code. You…', ['Send it', 'Never share it', 'Send half'], 1, 'Real support never needs your code.', 'two factor authentication'),
  L('tech-code', 'tech', '👨‍💻', 'What coding really is', [
    'Code is a list of exact instructions a computer follows, step by step.',
    'Computers do exactly what you say, not what you mean, so bugs happen.',
    'Free sites let you start in your browser in minutes.',
  ], 'Why do bugs happen in code?', ['Computers get tired', 'They do exactly what you wrote', 'Insects get inside'], 1, 'The instructions were slightly wrong, and the computer followed them.', 'learn to code free'),
  L('tech-algorithms', 'tech', '🔀', 'What an algorithm is', [
    'An algorithm is a recipe: a set of steps that solves a problem.',
    'Your feed’s algorithm picks posts it predicts you’ll watch longest.',
    'It learns from what you watch, so you can train it by what you skip.',
  ], 'A social feed algorithm mostly tries to…', ['Make you smarter', 'Keep you watching', 'Show posts in time order'], 1, 'Its goal is your attention.', 'how social media algorithms work'),
  L('tech-data', 'tech', '🕵', 'Free apps and your data', [
    'Many free apps make money by showing ads targeted with your data.',
    'Your likes, location and searches build a profile of you.',
    'Check app permissions: a torch app doesn’t need your contacts.',
  ], 'A free flashlight app wants your contacts. That’s…', ['Normal', 'A red flag', 'Required'], 1, 'It doesn’t need them to make light.', 'app permissions privacy'),
  L('tech-pixels', 'tech', '🟩', 'How screens make pictures', [
    'A screen is made of millions of tiny dots called pixels.',
    'Each pixel mixes red, green and blue light to make any colour.',
    'Squzo’s pixel art uses big pixels on purpose, for that retro look.',
  ], 'Which three colours make every colour on a screen?', ['Red, green, blue', 'Red, yellow, blue', 'Black, white, grey'], 0, 'RGB: red, green and blue light.', 'how pixels make color'),
  L('tech-wifi', 'tech', '📶', 'How Wi-Fi works', [
    'Wi-Fi sends data as radio waves between your device and a router.',
    'Walls and distance weaken the signal, so speed drops further away.',
    'Public Wi-Fi can be watched by others, so avoid logging in to banks on it.',
  ], 'What is risky on public Wi-Fi?', ['Reading news', 'Logging into your bank', 'Checking the weather'], 1, 'Others on the network may be able to snoop.', 'public wifi safety'),
  L('tech-ai-wrong', 'tech', '🤖', 'AI can be confidently wrong', [
    'AI chatbots predict likely words, so they can sound sure and still be wrong.',
    'They can invent facts, quotes or sources. This is called hallucination.',
    'For anything important, check a second trusted source.',
  ], 'An AI gives you a fact for homework. You should…', ['Trust it fully', 'Check it with another source', 'Never use AI'], 1, 'Great helper, not a final judge.', 'AI hallucination'),

  /* ---------------------------------------------------------------- world */
  L('wld-coffee', 'world', '☕', 'Where coffee came from', [
    'Coffee plants first grew wild in Ethiopia.',
    'Coffee drinking spread through Yemen and the Middle East before reaching Europe.',
    'Today it’s one of the most traded farm products in the world.',
  ], 'Where did coffee plants first grow wild?', ['Brazil', 'Ethiopia', 'Italy'], 1, 'Ethiopia, then Yemen spread the drink.', 'history of coffee'),
  L('wld-chess', 'world', '♟', 'Chess is about 1,500 years old', [
    'An early form of chess was played in India around the 500s.',
    'It travelled through Persia to Europe, where the rules changed over time.',
    'There are more possible chess games than atoms in the known universe.',
  ], 'Where did an early form of chess start?', ['India', 'France', 'Russia'], 0, 'India, then Persia, then Europe.', 'history of chess'),
  L('wld-salt', 'world', '🧂', 'Salt used to be worth a lot', [
    'Before fridges, salt was the main way to keep food from rotting.',
    'Some cities grew rich from salt trade, and wars were fought over it.',
    'The word “salary” may come from the Latin word for salt.',
  ], 'Why was salt so valuable?', ['It kept food from spoiling', 'It was shiny', 'It was rare everywhere'], 0, 'It preserved meat and fish for months.', 'history of salt trade'),
  L('wld-baltic-amber', 'world', '🟠', 'Baltic amber', [
    'Amber is tree resin that hardened over millions of years.',
    'The Baltic coast has the world’s largest amber deposits.',
    'Some pieces hold insects trapped around 40 million years ago.',
  ], 'What is amber made from?', ['Melted glass', 'Fossilised tree resin', 'Sea salt'], 1, 'Old tree resin that hardened.', 'Baltic amber'),
  L('wld-volcano', 'world', '🌋', 'Volcanoes build land', [
    'Volcanoes form where hot melted rock (magma) rises through Earth’s crust.',
    'Hawaii and Iceland were built by volcanoes.',
    'Volcanic soil is very fertile, which is why people farm near them.',
  ], 'Why do people farm near volcanoes?', ['Warm weather', 'Very fertile soil', 'Free water'], 1, 'Ash adds minerals that crops love.', 'volcanic soil fertile'),
  L('wld-migration', 'world', '🐦', 'Birds that fly across the world', [
    'Arctic terns fly from the Arctic to Antarctica and back every year.',
    'That’s about 70,000 km a year, the longest migration known.',
    'Birds use the Sun, stars and Earth’s magnetic field to find their way.',
  ], 'How do birds find their way when migrating?', ['GPS', 'Sun, stars and magnetism', 'They follow planes'], 1, 'They have built-in compasses.', 'Arctic tern migration'),
  L('wld-pi', 'world', '🥧', 'Pi never ends', [
    'Pi (π) is how many times a circle’s width fits around its edge: about 3.14.',
    'Its digits go on forever without repeating.',
    'Engineers use it for wheels, pipes, planets and anything round.',
  ], 'About what is pi?', ['2.17', '3.14', '4.20'], 1, 'Roughly 3.14159…', 'what is pi'),
  L('wld-desert', 'world', '🧊', 'The biggest desert is cold', [
    'A desert is a place with very little rain or snow, hot or cold.',
    'Antarctica gets so little that it counts as the largest desert on Earth.',
    'The Sahara is the largest hot desert.',
  ], 'Which is the largest desert on Earth?', ['Sahara', 'Antarctica', 'Gobi'], 1, 'Deserts are about dryness, not heat.', 'largest desert in the world'),

  /* ---------------------------------------------------------------- skills (new category) */
  L('sk-cpr', 'skills', '❤', 'What to do if someone collapses', [
    'Check if they respond and breathe normally. If not, call emergency services (112 in Europe).',
    'Push hard and fast in the middle of the chest, about 100–120 times a minute.',
    'Keep going until help or a defibrillator (AED) arrives. Doing something beats doing nothing.',
  ], 'What’s the emergency number across Europe?', ['911', '112', '999 only'], 1, '112 works in every EU country.', 'hands only CPR'),
  L('sk-knife', 'skills', '🔪', 'Basic knife safety in the kitchen', [
    'Curl your fingertips under, like a claw, and cut with the knuckles guiding the blade.',
    'A sharp knife is safer than a dull one because it doesn’t slip.',
    'Put a damp cloth under the board so it doesn’t slide.',
  ], 'Which knife is safer?', ['A dull one', 'A sharp one', 'Same'], 1, 'Dull knives need force and slip.', 'claw grip knife skills'),
  L('sk-eggs', 'skills', '🍳', 'Cook eggs three ways', [
    'Boiled: into boiling water, 7 minutes for jammy, 10 for hard. Then cold water.',
    'Scrambled: low heat, keep stirring, take off the heat while still a bit wet.',
    'Fried: medium heat, a little oil, lid on for a set top.',
  ], 'Why take scrambled eggs off the heat a bit early?', ['They keep cooking', 'To save gas', 'It’s tradition'], 0, 'Leftover heat finishes them, so they stay soft.', 'how to scramble eggs'),
  L('sk-negotiate-price', 'skills', '🗣', 'Ask for a better price', [
    'At markets or for used items, a polite “Is that your best price?” often works.',
    'Know the going price first, so you know what’s fair.',
    'Be ready to walk away kindly; it’s your strongest move.',
  ], 'What gives you the most power when negotiating?', ['Being loud', 'Being able to walk away', 'Paying first'], 1, 'If you don’t need the deal, you can ask for a better one.', 'how to negotiate price'),
  L('sk-email', 'skills', '✉', 'Write an email people answer', [
    'Put the point in the subject line: “Question about Saturday shift”.',
    'First line: what you need. Then a short reason.',
    'End with a clear ask and say thanks. Short emails get faster replies.',
  ], 'What should the first line of an email do?', ['Say what you need', 'Tell your life story', 'Apologise'], 0, 'Busy readers decide fast; lead with the ask.', 'how to write a professional email'),
  L('sk-learn', 'skills', '🧠', 'The best way to study', [
    'Testing yourself (recall) beats re-reading notes by a lot.',
    'Spread practice over days instead of cramming the night before.',
    'Explaining it simply to someone else shows what you really know.',
  ], 'Which study method works best?', ['Re-reading notes', 'Testing yourself', 'Highlighting'], 1, 'Pulling it from memory makes it stick. That’s why Squzo asks you a question.', 'active recall spaced repetition'),
  L('sk-interview', 'skills', '🤵', 'Nail a job interview', [
    'Research the place first and have one question ready to ask them.',
    'Answer with a short story: the situation, what you did, and the result.',
    'Arrive 10 minutes early, look people in the eye and thank them after.',
  ], 'Good way to answer “Tell me about a time you…”?', ['Yes or no', 'Situation, what you did, result', 'Change the topic'], 1, 'That’s the STAR method: Situation, Task, Action, Result.', 'STAR interview method'),
  L('sk-speed-read', 'skills', '📖', 'Read faster and remember more', [
    'Skim headings and pictures first to get the map.',
    'Read with a question in mind: “What’s the one idea here?”',
    'After each chapter, write one sentence about it. That doubles what you remember.',
  ], 'What helps you remember a chapter best?', ['Reading it fast twice', 'Writing one sentence about it', 'Reading in bed'], 1, 'Summarising makes your brain process it.', 'how to remember what you read'),
  L('sk-tyre', 'skills', '🚲', 'Fix a flat bike tyre', [
    'Remove the wheel, lever the tyre off and pull out the inner tube.',
    'Pump it up and find the hole by listening or dipping it in water for bubbles.',
    'Patch it (or use a new tube), check the tyre for the sharp thing, then refit.',
  ], 'How can you find a tiny hole in a tube?', ['Look at it in the dark', 'Dip it in water and watch for bubbles', 'Shake it'], 1, 'Escaping air makes bubbles.', 'how to fix a bike puncture'),
  L('sk-public-speak', 'skills', '🎙', 'Speak in front of people', [
    'Nerves are normal; even pros feel them. Slow breathing helps.',
    'Know your first two sentences by heart, then talk from notes.',
    'Look at a few friendly faces and pause instead of saying “um”.',
  ], 'What helps most against “um”?', ['Talking faster', 'Pausing', 'Looking at the floor'], 1, 'A short pause sounds confident.', 'public speaking tips'),
  L('sk-touch-type', 'skills', '⌨', 'Learn to touch type', [
    'Touch typing means typing without looking, using all ten fingers.',
    'Your index fingers rest on F and J; feel the little bumps.',
    'Ten minutes a day for a few weeks can double your speed, a skill for every job.',
  ], 'Which keys have bumps to guide your fingers?', ['A and L', 'F and J', 'Q and P'], 1, 'Index fingers home on F and J.', 'free touch typing practice'),
  L('sk-first-aid-burn', 'skills', '🔥', 'First aid for a small burn', [
    'Cool it under cool running water for 20 minutes.',
    'No ice, butter or toothpaste: they can make it worse.',
    'Cover loosely with cling film or a clean cloth. Big or deep burns need a doctor.',
  ], 'How long should you cool a burn?', ['1 minute', '20 minutes', 'Never, use butter'], 1, '20 minutes of cool running water.', 'first aid for burns'),
  L('sk-plan-week', 'skills', '🗓', 'Plan your week in 10 minutes', [
    'On Sunday, list what must happen this week: school, sport, work, plans.',
    'Put your biggest goal into the calendar first, as a fixed time.',
    'Leave gaps: plans with no breathing room fall apart.',
  ], 'What should go in the calendar first?', ['Small chores', 'Your most important goal', 'Nothing'], 1, 'Big rocks first, then sand fills the gaps.', 'big rocks time management'),
  L('sk-memory-palace', 'skills', '🏰', 'The memory palace trick', [
    'Picture a place you know well, like your home.',
    'Put each thing you need to remember in a room, as a silly, vivid image.',
    'To recall, walk through the rooms in your mind. Memory champions use this.',
  ], 'What makes the memory palace work?', ['Repeating words fast', 'Linking things to places you know', 'Writing them down'], 1, 'Your brain is great at remembering places.', 'method of loci'),
  L('sk-budget-shop', 'skills', '🥕', 'Shop for food on a budget', [
    'Make a list at home and stick to it.',
    'Shop after eating: hungry shoppers buy more snacks.',
    'Store brands are often made in the same factories as big brands.',
  ], 'When should you go food shopping?', ['When hungry', 'After eating', 'At midnight'], 1, 'A full stomach means fewer impulse buys.', 'grocery shopping on a budget'),
  L('sk-sleep-routine', 'skills', '🌙', 'Fall asleep faster', [
    'Go to bed and wake at about the same time, even at weekends.',
    'Dim screens and lights for the last hour; light tells your brain it’s daytime.',
    'Keep the room cool, dark and quiet.',
  ], 'What helps your body clock most?', ['Same wake time every day', 'Long naps', 'Coffee at night'], 0, 'A steady wake time sets your rhythm.', 'sleep hygiene tips'),

  /* ---------------------------------------------------------------- move */
  A('mv-wall-sit', 'body', '🧱', 'Wall sit challenge', 'Back against a wall, knees at 90°. Hold 30 s, rest, do it 3 times. Try to beat your time.', 5),
  A('mv-pushup-ladder', 'body', '💪', 'Push-up ladder', '1 push-up, rest, 2, rest, 3… up to as high as you can with good form. Knees on the floor is fine.', 10),
  A('mv-throw', 'body', '🏀', 'Test the 45° throw', 'Throw a ball (or a rolled sock) at a low, a 45° and a high angle. Which one goes furthest?', 10),
  A('mv-park-loop', 'body', '🌳', 'Park loop', 'Walk or jog one full loop of the nearest park, without your phone in your hand.', 20),
  A('mv-stairs-sprint', 'body', '🏃', 'Stair sprints', 'Walk up a flight of stairs fast, walk down slowly. 5 times.', 10),
  A('mv-posture', 'body', '🧍', 'Posture check-ins', 'Three times today, stand tall: ears over shoulders, shoulders back and down, 5 slow breaths.', 3),

  /* ---------------------------------------------------------------- people */
  A('soc-teach', 'social', '🧑‍🏫', 'Teach someone a skill', 'Show a friend or family member something you’re good at for 10 minutes: a trick, a game move, a recipe.', 10),
  A('soc-praise-public', 'social', '👏', 'Praise someone to others', 'Tell someone else about something great a friend did. Good words travel.', 2),
  A('soc-question-day', 'social', '💭', 'Ask a big question', 'At dinner or in a chat, ask: “What’s something you changed your mind about?” Then listen.', 10),
  A('soc-mentor', 'social', '🧓', 'Ask an adult for one tip', 'Ask an adult you respect: “What’s one money or work tip you wish you’d known at my age?” Write it down.', 10),
  A('soc-team-game', 'social', '🎲', 'Play a game together', 'A board game, card game or a kickabout with real people, phones away.', 30),
  A('soc-sorry', 'social', '🕊', 'Fix a small falling-out', 'If something’s been awkward with someone, send a short, honest message to clear the air.', 5),

  /* ---------------------------------------------------------------- create */
  A('cr-pixel', 'creative', '👾', 'Draw your own pixel art', 'On squared paper (or a free pixel app), draw a 16×16 pixel character or item. Photo of it.', 20, true),
  A('cr-comic', 'creative', '💬', 'Draw a 3-panel comic', 'Three boxes, one tiny story: setup, twist, punchline. Stick figures are fine. Photo of it.', 15, true),
  A('cr-business-card', 'creative', '🪪', 'Design your future business card', 'Your name, the job or business you want, and a logo. Photo of your design.', 15, true),
  A('cr-poem', 'creative', '📜', 'Write a 4-line poem', 'Four lines about something you saw today. Rhymes optional. Photo of it written down.', 10, true),
  A('cr-room-sketch', 'creative', '📐', 'Sketch your dream room', 'Draw the room you want from above: bed, desk, everything. Photo of it.', 15, true),
  A('cr-snack', 'creative', '🥪', 'Invent a snack', 'Make a snack combo you’ve never tried, from what’s at home. Photo before you eat it.', 10, true),

  /* ---------------------------------------------------------------- focus */
  A('fo-read-10', 'focus', '📕', 'Ten pages of a non-fiction book', 'Read ten pages of a book that teaches something real: money, history, science or a skill.', 20),
  A('fo-money-check', 'focus', '💶', 'Check your money', 'Look at what you have and what you spent this week. Write one thing to change.', 5),
  A('fo-learn-video', 'focus', '🎓', 'Learn from one tutorial', 'Pick one skill and watch a single tutorial on it start to finish, then try it once.', 20),
  A('fo-no-sugar', 'focus', '🚫', 'No sugary drinks today', 'Water, tea or milk only. Notice your energy in the afternoon.', 2),
  A('fo-hard-first', 'focus', '🐸', 'Hardest thing first', 'Do the task you least want to do before anything else today.', 20),
  A('fo-idea-list', 'focus', '💡', 'Ten ideas list', 'Write ten ways you could earn €50 this month. Bad ideas count; quantity first.', 10),

  /* ---------------------------------------------------------------- home */
  A('hm-fridge', 'home', '🧊', 'Clear out the fridge', 'Throw away anything old, wipe one shelf, and line up what needs eating first. Photo after.', 15, true),
  A('hm-shoes', 'home', '👞', 'Clean your shoes', 'Clean one pair of shoes or trainers until they look nearly new. Photo of them.', 15, true),
  A('hm-laundry', 'home', '🧺', 'Do one load of laundry', 'Wash, dry and fold one load start to finish. Photo of the folded pile.', 30, true),
  A('hm-cables', 'home', '🔌', 'Tidy your cables', 'Untangle and tie up the cables around your desk or bed. Photo of the result.', 10, true),
  A('hm-sell', 'home', '🏷', 'List one thing to sell', 'Find one thing you don’t use and photograph it like a seller would. Price it by checking similar ones.', 15, true),
  A('hm-cook-family', 'home', '🍝', 'Cook dinner for home', 'Cook one simple dinner for the people you live with. Photo of the table.', 40, true),
];
