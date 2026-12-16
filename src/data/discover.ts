import type { Difficulty } from '../lib/types';
import { DISCOVER_MORE } from './discoverMore';
import { DISCOVER_USEFUL } from './discoverUseful';

/**
 * Discover quests (2026-12-01): one bonus quest a day that makes you a little more curious.
 *
 * Learning quests come with a tiny lesson (three short points) and one question to check it stuck.
 * The rest are things to do: move, talk to people, make something, focus, sort your space.
 * Categories take turns day by day (see lib/discover.ts), and a quest doesn't come back until
 * most of its category has been seen, so it rarely repeats.
 *
 * Writing rules: plain words, one idea per point, nothing that needs paid tools, nothing personal
 * to share. Facts are well established (no hot takes). "Go deeper" is a search you can type in.
 */

export type DiscoverCat =
  | 'finance'
  | 'psychology'
  | 'science'
  | 'history'
  | 'business'
  | 'tech'
  | 'world'
  | 'body'
  | 'social'
  | 'creative'
  | 'focus'
  | 'home'
  | 'skills';

export interface Lesson {
  /** Three short points: the thing to learn. */
  points: string[];
  /** One question about it. */
  q: string;
  options: [string, string, string];
  answer: 0 | 1 | 2;
  /** Shown after answering: why that's right. */
  why: string;
  /** A search to go deeper (optional). */
  deeper?: string;
}

export interface DiscoverQuest {
  id: string;
  cat: DiscoverCat;
  icon: string;
  title: string;
  /** What to actually do, in one or two sentences. */
  what: string;
  minutes: number;
  learn?: Lesson;
  /** Things you make or sort: a photo of the result proves it (XP needs it). */
  photo?: boolean;
}

export const CAT_INFO: Record<DiscoverCat, { label: string; icon: string; learn: boolean }> = {
  finance: { label: 'Money', icon: '💰', learn: true },
  psychology: { label: 'Mind', icon: '🧠', learn: true },
  science: { label: 'Science', icon: '🔬', learn: true },
  history: { label: 'History', icon: '🏛', learn: true },
  business: { label: 'Business', icon: '💼', learn: true },
  tech: { label: 'Tech', icon: '💻', learn: true },
  world: { label: 'World', icon: '🌍', learn: true },
  body: { label: 'Move', icon: '🏃', learn: false },
  social: { label: 'People', icon: '💬', learn: false },
  creative: { label: 'Create', icon: '🎨', learn: false },
  focus: { label: 'Focus', icon: '🎯', learn: false },
  home: { label: 'Home', icon: '🏠', learn: false },
  skills: { label: 'Skills', icon: '🛠', learn: true },
};

export function difficultyFor(minutes: number): Difficulty {
  return minutes <= 5 ? 'easy' : minutes <= 15 ? 'medium' : 'hard';
}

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

export const DISCOVER: DiscoverQuest[] = [
  /* ---------------------------------------------------------------- money */
  L('fin-compound', 'finance', '📈', 'Learn how compound interest works', [
    'Interest is what money earns while it is saved or invested.',
    'With compound interest, next year you earn interest on your money AND on last year’s interest.',
    'So time matters most: €100 a month from age 18 grows far more than the same from age 30.',
  ], '€1,000 earns 10% a year, compounding. Roughly how much after 2 years?', ['€1,200', '€1,210', '€1,100'], 1, 'Year 1: €1,100. Year 2: 10% of €1,100 = €110 more, so €1,210. The extra €10 is interest on interest.', 'compound interest calculator'),
  L('fin-assets', 'finance', '🏦', 'Assets vs liabilities', [
    'An asset puts money in your pocket over time (savings, investments, a business, a skill you can sell).',
    'A liability takes money out over time (a loan, a phone contract, a car you pay off).',
    'Getting richer is mostly buying more assets and fewer liabilities, not earning more and spending it all.',
  ], 'Which of these is an asset?', ['A new phone on a 24-month plan', 'Money in an index fund', 'A car loan'], 1, 'The fund can grow and pay you. The phone plan and the loan take money every month.', 'assets and liabilities explained'),
  L('fin-inflation', 'finance', '🎈', 'How inflation eats your money', [
    'Inflation means prices rise over time, so the same money buys less.',
    'At 3% inflation, something that costs €100 today costs about €134 in 10 years.',
    'Cash under the mattress loses value; money that grows faster than inflation keeps it.',
  ], 'Your savings earn 1% a year and inflation is 4%. What happens?', ['You get richer', 'You can buy less each year', 'Nothing changes'], 1, 'Prices grow faster than your money, so its buying power shrinks about 3% a year.', 'inflation purchasing power'),
  L('fin-index', 'finance', '🧺', 'What an index fund is', [
    'An index fund buys a little of every company in a list, like the 500 biggest in the US.',
    'You don’t pick winners: you own the whole market, so one bad company hurts less.',
    'Fees are usually very low, which matters a lot over decades.',
  ], 'Why do many people pick index funds?', ['They never go down', 'Low fees and spread-out risk', 'They pick the best companies'], 1, 'They can and do go down sometimes, but you own many companies at a small cost.', 'what is an index fund'),
  L('fin-emergency', 'finance', '🛟', 'What an emergency fund is for', [
    'An emergency fund is money kept aside only for surprises: a broken phone, a lost job, a doctor’s bill.',
    'A common goal is 3 to 6 months of basic costs. When you’re young, even €300 is a great start.',
    'It stops one bad week from turning into debt.',
  ], 'Which is a good use of an emergency fund?', ['New sneakers on sale', 'Your bike breaks and you need it for work', 'A concert ticket'], 1, 'It’s for things you truly need and didn’t plan. Sales and fun get their own savings.', 'emergency fund how much'),
  L('fin-profit', 'finance', '🧾', 'How businesses make a profit', [
    'Revenue is all the money customers pay. Costs are everything the business pays out.',
    'Profit = revenue minus costs. A busy shop can still lose money if costs are too high.',
    'Margin is the share of each sale you keep: sell at €10, it cost €6, the margin is 40%.',
  ], 'A lemonade stand sells €50 a day and spends €35 on lemons, sugar and cups. Profit?', ['€50', '€15', '€85'], 1, '€50 revenue minus €35 costs = €15 profit.', 'revenue vs profit'),
  L('fin-budget', 'finance', '📊', 'The 50/30/20 rule', [
    'A simple budget: about 50% of income for needs, 30% for wants, 20% for saving.',
    'Needs keep life running (rent, food, transport). Wants are nice extras.',
    'It’s a starting point, not a law. Saving anything every month beats saving nothing.',
  ], 'You get €200 a month. With 50/30/20, how much goes to saving?', ['€20', '€40', '€100'], 1, '20% of €200 is €40.', '50/30/20 budget'),
  L('fin-credit', 'finance', '💳', 'Why credit card debt is dangerous', [
    'A credit card lends you money. If you don’t pay it all back each month, you pay interest.',
    'Card interest is often 15–25% a year, much more than savings earn.',
    'Paying only the minimum can make a purchase cost far more than its price, and take years to clear.',
  ], 'What’s the safest way to use a credit card?', ['Pay the minimum each month', 'Pay the full amount each month', 'Use it when your bank account is empty'], 1, 'Paying it all off each month means you pay no interest at all.', 'credit card interest minimum payment'),
  L('fin-72', 'finance', '⏳', 'The rule of 72', [
    'Divide 72 by a yearly growth rate to guess how many years money takes to double.',
    'At 6% a year: 72 ÷ 6 = about 12 years to double.',
    'It works for debt too: at 24% interest, what you owe doubles in about 3 years.',
  ], 'At 8% a year, about how long until money doubles?', ['9 years', '18 years', '4 years'], 0, '72 ÷ 8 = 9 years.', 'rule of 72'),
  L('fin-opportunity', 'finance', '⚖', 'Opportunity cost', [
    'Opportunity cost is what you give up when you choose something.',
    'Spending €60 on a game means not putting €60 toward your bike fund.',
    'It applies to time too: an hour scrolling is an hour not spent learning or resting.',
  ], 'You skip a part-time shift to go to a party. What’s the opportunity cost?', ['The party ticket', 'The pay you would have earned', 'Nothing'], 1, 'What you gave up is the shift’s pay.', 'opportunity cost examples'),
  L('fin-dca', 'finance', '🪜', 'Investing a little every month', [
    'Investing the same amount every month is called dollar-cost averaging.',
    'When prices are low, your money buys more; when they’re high, it buys less.',
    'You don’t have to guess the perfect moment, which even professionals rarely manage.',
  ], 'Why invest a fixed amount every month?', ['It guarantees profit', 'You don’t need to time the market', 'Prices only go up'], 1, 'Nothing guarantees profit, but it removes the guessing.', 'dollar cost averaging'),
  L('fin-scams', 'finance', '🎣', 'Spot a money scam', [
    'Scams promise big, fast, “guaranteed” returns. Real investing never guarantees anything.',
    'They rush you (“only today!”) and ask you to keep it secret or pay in crypto or gift cards.',
    'If someone you met online talks about investing, stop. That’s the most common scam today.',
  ], 'Which message is most likely a scam?', ['Your bank app shows your balance', '“Double your money in 7 days, guaranteed”', 'A shop receipt by email'], 1, 'Guaranteed, fast, huge returns are the classic sign.', 'investment scam warning signs'),
  L('fin-tax', 'finance', '🏛', 'Gross vs net pay', [
    'Gross pay is your wage before anything is taken off.',
    'Net pay is what lands in your account after taxes and social contributions.',
    'When you compare jobs or plan a budget, use net pay.',
  ], 'You budget your month with…', ['Gross pay', 'Net pay', 'The highest number you can find'], 1, 'Net pay is the money you actually get to use.', 'gross vs net salary'),
  L('fin-diversify', 'finance', '🥚', 'Don’t put all your eggs in one basket', [
    'Diversifying means spreading money over many different things.',
    'If one company or coin crashes, the rest keeps you safe.',
    'Owning one hyped stock is gambling; owning thousands through a fund is investing.',
  ], 'Which portfolio is more diversified?', ['All savings in one crypto coin', 'A fund with 1,000 companies', 'Shares of your favourite game studio'], 1, 'A thousand companies spread the risk far more.', 'diversification investing'),

  /* ---------------------------------------------------------------- mind */
  L('psy-confirm', 'psychology', '🔍', 'Confirmation bias', [
    'We notice and believe things that agree with what we already think.',
    'We also skip or doubt facts that disagree with us, without realising it.',
    'A fix: before deciding, look for one good argument for the other side.',
  ], 'Someone sure their team is best only reads fan pages that agree. That’s…', ['Confirmation bias', 'Good research', 'Luck'], 0, 'Only reading what agrees with you is confirmation bias.', 'confirmation bias examples'),
  L('psy-habit', 'psychology', '🔁', 'How habits form', [
    'A habit has a loop: a cue (trigger), a routine (what you do) and a reward.',
    'To build one, make the cue obvious and the start tiny: one push-up, one page.',
    'To break one, make the cue harder to see: phone in another room, snacks out of sight.',
  ], 'Best first step to start a reading habit?', ['Plan to read 2 hours a day', 'Put a book on your pillow and read 1 page', 'Wait until you feel motivated'], 1, 'An obvious cue and a tiny start beat big plans.', 'habit loop cue routine reward'),
  L('psy-procrastinate', 'psychology', '🐢', 'Why we procrastinate', [
    'Procrastination is mostly about avoiding a bad feeling (boredom, fear of failing), not laziness.',
    'The brain picks what feels good now over what pays off later.',
    'Trick: shrink the task until it’s easy to start, like “open the document and write one line”.',
  ], 'Procrastination is mostly about…', ['Being lazy', 'Avoiding an unpleasant feeling', 'Having too much time'], 1, 'It’s an emotion problem more than a time problem.', 'why do we procrastinate'),
  L('psy-sleep-memory', 'psychology', '😴', 'How sleep fixes memories', [
    'While you sleep, the brain replays the day and moves memories into long-term storage.',
    'Students who sleep after studying remember more than those who stay up.',
    'An all-nighter before a test usually hurts more than it helps.',
  ], 'Best plan the night before a test?', ['Study all night', 'Review, then sleep well', 'Drink energy drinks and cram'], 1, 'Sleep locks in what you learned.', 'sleep and memory consolidation'),
  L('psy-motivation', 'psychology', '🔥', 'Motivation follows action', [
    'We often wait to feel motivated before starting. It usually works the other way round.',
    'Starting a small part gives a quick win, and that win makes you want to continue.',
    'Discipline is just doing the first two minutes on days you don’t feel like it.',
  ], 'You don’t feel like training today. What works best?', ['Wait for motivation', 'Do 2 minutes and see', 'Skip the week'], 1, 'Action creates motivation more often than the other way.', 'motivation follows action'),
  L('psy-dunning', 'psychology', '🎓', 'The Dunning–Kruger effect', [
    'Beginners often feel more confident than they should, because they don’t yet see what they don’t know.',
    'As you learn more, confidence often drops before it grows again.',
    'Feeling unsure while learning is normal and usually a sign of progress.',
  ], 'After a week of guitar you feel worse than on day one. That’s probably…', ['You have no talent', 'You now see how much there is to learn', 'The guitar is broken'], 1, 'Seeing your mistakes means your ear is improving.', 'Dunning Kruger effect'),
  L('psy-dopamine', 'psychology', '📱', 'Why apps are hard to put down', [
    'Dopamine is a brain chemical about wanting and expecting a reward.',
    'Feeds give rewards at random (a funny video, then three boring ones), which keeps us scrolling.',
    'Turning off notifications and keeping the phone away removes the cue.',
  ], 'Why is endless scrolling so sticky?', ['Every post is great', 'Rewards come at random', 'Phones are heavy'], 1, 'Unpredictable rewards are the strongest pull, like a slot machine.', 'variable reward schedule social media'),
  L('psy-growth', 'psychology', '🌱', 'Growth mindset', [
    'A growth mindset is believing skills can be built with practice.',
    'People who think this way try harder after failing, because failure means “not yet”.',
    'Saying “I can’t do this yet” instead of “I’m bad at this” is a small but real change.',
  ], 'Which sounds like a growth mindset?', ['I’m just bad at maths', 'I can’t do this yet', 'Some people are born smart'], 1, '“Yet” leaves the door open to improving.', 'growth mindset Carol Dweck'),
  L('psy-anchor', 'psychology', '⚓', 'Anchoring', [
    'The first number we see sticks in our head and shapes what feels normal.',
    'A jacket “was €200, now €90” feels cheap, even if it was only ever worth €60.',
    'Before buying, ask: what would I pay if I’d never seen the first price?',
  ], 'A shop shows a €500 watch next to a €150 one. The €150 watch now seems…', ['Cheaper than it is', 'More expensive', 'The same'], 0, 'The €500 anchor makes €150 feel like a bargain.', 'anchoring bias pricing'),
  L('psy-spotlight', 'psychology', '🔦', 'The spotlight effect', [
    'We think people notice us (a bad hair day, a mistake) much more than they really do.',
    'In studies, people guessed twice as many others noticed their embarrassing T-shirt as really did.',
    'Most people are busy thinking about themselves.',
  ], 'You trip a little walking into class. How many people remember tomorrow?', ['Everyone', 'Almost nobody', 'Exactly half'], 1, 'Others notice far less than we fear.', 'spotlight effect study'),
  L('psy-flow', 'psychology', '🌊', 'Flow', [
    'Flow is the feeling of being so absorbed in something that time flies.',
    'It happens when a task is hard enough to need focus but not so hard you give up.',
    'No notifications and a clear goal make flow much more likely.',
  ], 'When does flow usually happen?', ['When a task is far too easy', 'When the challenge matches your skill', 'When you multitask'], 1, 'Just-right difficulty plus focus.', 'flow state psychology'),
  L('psy-gratitude', 'psychology', '🙏', 'Why gratitude works', [
    'Our brains notice problems faster than good things (it kept our ancestors alive).',
    'Writing down a few good things each day trains attention toward what’s going right.',
    'Studies link it to better mood and sleep after a few weeks.',
  ], 'Why does writing down good things help?', ['It changes your past', 'It trains your attention', 'It makes problems vanish'], 1, 'You practise noticing what’s good.', 'gratitude journal research'),

  /* ---------------------------------------------------------------- science */
  L('sci-blackhole', 'science', '🕳', 'What a black hole is', [
    'A black hole is a place where so much mass is squeezed so small that gravity traps even light.',
    'Many form when a giant star runs out of fuel and collapses.',
    'In 2019 scientists published the first picture of one, in the galaxy M87.',
  ], 'Why can’t we see a black hole directly?', ['It’s too far away', 'Light can’t escape it', 'It’s painted black'], 1, 'Its gravity is so strong that light can’t get out.', 'first image of a black hole'),
  L('sci-electricity', 'science', '⚡', 'How electricity works', [
    'Electricity is the flow of tiny charged particles called electrons through a material like copper.',
    'Voltage is the push, current is how much flows, resistance is what slows it down.',
    'A switch just opens or closes the loop: no closed loop, no flow.',
  ], 'Why does flipping a switch turn a lamp off?', ['It uses up the electricity', 'It breaks the loop the current needs', 'It cools the bulb'], 1, 'Current needs a complete circuit. The switch opens it.', 'voltage current resistance explained'),
  L('sci-sky', 'science', '🌤', 'Why the sky is blue', [
    'Sunlight is made of all colours mixed together.',
    'Air scatters short blue waves of light much more than long red ones.',
    'At sunset, light passes through more air, the blue gets scattered away, and reds and oranges are left.',
  ], 'Why are sunsets red and orange?', ['The sun cools down', 'Light passes through more air', 'Clouds paint it'], 1, 'More air scatters away the blue, leaving reds.', 'Rayleigh scattering'),
  L('sci-immune', 'science', '🛡', 'How your immune system works', [
    'White blood cells patrol your body looking for germs that don’t belong.',
    'When they meet a new germ, they make antibodies shaped to grab exactly that germ.',
    'Your body remembers it, so next time it reacts much faster. That’s how vaccines train you safely.',
  ], 'How does a vaccine protect you?', ['It kills every germ in the room', 'It trains your immune memory', 'It replaces your blood'], 1, 'It shows your body a harmless version so it remembers.', 'how vaccines train the immune system'),
  L('sci-brain', 'science', '🧠', 'How your brain sends messages', [
    'Your brain has around 86 billion nerve cells called neurons.',
    'They pass signals with tiny electrical pulses and chemicals across small gaps called synapses.',
    'Connections you use often get stronger: that’s learning, in a physical way.',
  ], 'What happens when you practise a skill?', ['Neurons get bigger heads', 'The connections you use get stronger', 'Nothing physical'], 1, 'Practice strengthens the pathways you use.', 'neuroplasticity explained'),
  L('sci-seasons', 'science', '🌍', 'Why we have seasons', [
    'Earth is tilted about 23.5° as it goes round the Sun.',
    'When your half leans toward the Sun, sunlight hits more directly and days are longer: summer.',
    'It’s not about distance: Earth is actually closest to the Sun in early January.',
  ], 'What causes the seasons?', ['Distance to the Sun', 'Earth’s tilt', 'The Moon'], 1, 'The tilt changes how directly sunlight hits you.', 'why do we have seasons'),
  L('sci-photosynthesis', 'science', '🌿', 'How plants make food from light', [
    'Plants take in carbon dioxide from the air and water from the soil.',
    'Using sunlight, they turn these into sugar (their food) and release oxygen.',
    'Almost all the oxygen you breathe was made by plants and ocean algae.',
  ], 'What do plants give off during photosynthesis?', ['Carbon dioxide', 'Oxygen', 'Nitrogen'], 1, 'They release oxygen and keep the carbon to build sugar.', 'photosynthesis simple'),
  L('sci-dna', 'science', '🧬', 'What DNA is', [
    'DNA is a long molecule in almost every cell. It’s the instruction book for building you.',
    'It’s written with just four “letters” (A, T, C, G) in very long sequences.',
    'You share about 99.9% of your DNA with every other human.',
  ], 'How many different letters does DNA use?', ['2', '4', '26'], 1, 'A, T, C and G.', 'what is DNA'),
  L('sci-light-speed', 'science', '💫', 'Looking back in time', [
    'Light travels about 300,000 km every second, but space is huge.',
    'Sunlight takes about 8 minutes to reach us, so you see the Sun as it was 8 minutes ago.',
    'Some stars you see are so far that their light left them thousands of years ago.',
  ], 'You look at the Sun (never directly!). You see it as it was…', ['Right now', 'About 8 minutes ago', 'A year ago'], 1, 'Its light needs about 8 minutes to get here.', 'how long does sunlight take to reach Earth'),
  L('sci-plastic', 'science', '♻', 'Why plastic lasts so long', [
    'Plastic is made of long chains of molecules that bacteria have barely learned to eat.',
    'A plastic bottle can take hundreds of years to break down, and then into tiny microplastics.',
    'Reusing beats recycling, and recycling beats throwing away.',
  ], 'What’s best for a plastic bottle?', ['Throw it in the bin', 'Reuse it, then recycle it', 'Burn it'], 1, 'Reuse first, then recycle.', 'microplastics explained'),
  L('sci-water', 'science', '💧', 'Why ice floats', [
    'Most things shrink when they freeze, but water expands.',
    'So ice is lighter than the same amount of liquid water, and it floats.',
    'That’s why lakes freeze from the top, and fish survive winter under the ice.',
  ], 'Why does ice float?', ['It contains air bubbles only', 'Water expands when it freezes', 'Cold things rise'], 1, 'Frozen water takes more space, so it’s less dense.', 'why does ice float'),
  L('sci-gravity', 'science', '🍎', 'Gravity on other planets', [
    'Gravity depends on how much mass a planet has and how big it is.',
    'On the Moon you weigh about one sixth of your Earth weight.',
    'Your mass (how much stuff you are made of) stays the same everywhere.',
  ], 'You weigh 60 kg on Earth. About how much on the Moon?', ['10 kg', '60 kg', '120 kg'], 0, 'One sixth of 60 is 10.', 'weight on other planets'),
  L('sci-muscle', 'science', '💪', 'How muscles get stronger', [
    'Training causes tiny damage in muscle fibres.',
    'While you rest, sleep and eat protein, the body repairs them a little stronger.',
    'So the growth happens on rest days, not during the workout itself.',
  ], 'When do muscles actually get stronger?', ['During the workout', 'While recovering afterwards', 'Only in summer'], 1, 'Repair during rest is where the gains happen.', 'muscle protein synthesis recovery'),
  L('sci-caffeine', 'science', '☕', 'How caffeine works', [
    'During the day a chemical called adenosine builds up and makes you sleepy.',
    'Caffeine blocks it for a while, so you feel awake, but the tiredness is only borrowed.',
    'About half of it is still in your body 5–6 hours later, so an afternoon energy drink can ruin sleep.',
  ], 'Why can a 5 pm coffee hurt your sleep?', ['It’s too hot', 'Caffeine lasts hours in your body', 'Coffee has sugar'], 1, 'Half of it is still active around bedtime.', 'caffeine half life sleep'),

  /* ---------------------------------------------------------------- history */
  L('his-printing', 'history', '📜', 'The printing press', [
    'Around 1450, Johannes Gutenberg built a press with movable metal letters.',
    'Books went from hand-copied (months each) to printed in large numbers.',
    'Ideas spread fast: science, news and education changed Europe within a century.',
  ], 'What did the printing press change most?', ['How fast ideas spread', 'How people farmed', 'The weather'], 0, 'Cheap books spread knowledge quickly.', 'Gutenberg printing press impact'),
  L('his-moon', 'history', '🚀', 'The first Moon landing', [
    'On 20 July 1969, Apollo 11 landed on the Moon.',
    'Neil Armstrong and Buzz Aldrin walked on it; Michael Collins stayed in orbit.',
    'The computer that guided them had less power than a modern calculator.',
  ], 'In what year did humans first walk on the Moon?', ['1959', '1969', '1979'], 1, 'Apollo 11, July 1969.', 'Apollo 11'),
  L('his-wall', 'history', '🧱', 'The fall of the Berlin Wall', [
    'From 1961 a wall split Berlin into East (communist) and West.',
    'On 9 November 1989, after mass protests, the border was suddenly opened.',
    'Germany reunited in 1990, and the Baltic states, including Lithuania, regained independence around the same time.',
  ], 'When did the Berlin Wall fall?', ['1945', '1989', '2001'], 1, '9 November 1989.', 'fall of the Berlin Wall'),
  L('his-baltic', 'history', '🤝', 'The Baltic Way', [
    'On 23 August 1989, about two million people held hands across Estonia, Latvia and Lithuania.',
    'The human chain was around 675 km long, a peaceful protest for freedom.',
    'Within two years all three countries were independent again.',
  ], 'What was the Baltic Way?', ['A highway', 'A human chain for freedom', 'A football match'], 1, 'Two million people joined hands in a peaceful protest.', 'Baltic Way 1989'),
  L('his-curie', 'history', '⚗', 'Marie Curie', [
    'Marie Curie studied radioactivity and discovered two elements: polonium and radium.',
    'She was the first woman to win a Nobel Prize, and the first person to win two.',
    'Her notebooks are still radioactive today and kept in lead-lined boxes.',
  ], 'What is Marie Curie famous for?', ['Inventing the phone', 'Work on radioactivity', 'Painting the Mona Lisa'], 1, 'Radioactivity and two Nobel Prizes.', 'Marie Curie'),
  L('his-internet', 'history', '🌐', 'How the web began', [
    'The internet started as a US research network in 1969 (ARPANET).',
    'In 1989 Tim Berners-Lee, at CERN, invented the World Wide Web: pages and links.',
    'He gave it away for free, which is a big reason it spread everywhere.',
  ], 'Who invented the World Wide Web?', ['Steve Jobs', 'Tim Berners-Lee', 'Bill Gates'], 1, 'Tim Berners-Lee, 1989, at CERN.', 'Tim Berners-Lee World Wide Web'),
  L('his-penicillin', 'history', '🧫', 'The accidental antibiotic', [
    'In 1928 Alexander Fleming noticed mould killing bacteria on a dish he’d left out.',
    'The mould made penicillin, the first widely used antibiotic.',
    'Infections that used to kill became curable, saving many millions of lives.',
  ], 'How was penicillin discovered?', ['By accident, from mould', 'From a volcano', 'In space'], 0, 'A forgotten dish grew mould that killed bacteria.', 'Fleming penicillin discovery'),
  L('his-pyramids', 'history', '🔺', 'Who built the pyramids', [
    'The Great Pyramid of Giza was built around 4,500 years ago for the pharaoh Khufu.',
    'Workers were paid labourers who lived in nearby towns, not slaves as old stories said.',
    'It was the tallest human-made building on Earth for about 3,800 years.',
  ], 'About how old is the Great Pyramid?', ['450 years', '4,500 years', '45,000 years'], 1, 'Around 4,500 years.', 'Great Pyramid of Giza workers'),
  L('his-steam', 'history', '🚂', 'The Industrial Revolution', [
    'From around 1760, machines powered by steam began to replace hand work in Britain.',
    'Factories, railways and cities grew fast; how people lived and worked changed completely.',
    'It also brought child labour and pollution, which led to new laws.',
  ], 'What powered the first Industrial Revolution?', ['Electricity', 'Steam', 'Solar panels'], 1, 'Steam engines, mostly burning coal.', 'Industrial Revolution explained'),
  L('his-mandela', 'history', '✊', 'Nelson Mandela', [
    'Nelson Mandela fought apartheid, South Africa’s system of racial separation.',
    'He spent 27 years in prison, then was released in 1990.',
    'In 1994 he became South Africa’s first Black president and worked for reconciliation.',
  ], 'How long was Mandela in prison?', ['2 years', '27 years', '50 years'], 1, '27 years, before becoming president.', 'Nelson Mandela'),

  /* ---------------------------------------------------------------- business */
  L('biz-model', 'business', '🎮', 'How free games make money', [
    'Many games are free to download and earn from a small share of players who buy things.',
    'This is called “freemium”: free for most, paid extras for some.',
    'Others earn from ads, or sell the game once (premium).',
  ], 'A free mobile game mostly earns money from…', ['Every player paying a little', 'A few players buying extras', 'Government money'], 1, 'Often a small share of players pay for most of the income.', 'freemium business model'),
  L('biz-brand', 'business', '🏷', 'What branding really is', [
    'A brand is what people feel and expect when they hear a name, not just the logo.',
    'Strong brands keep a promise every time (same quality, same feeling).',
    'That trust is why people pay more for some brands.',
  ], 'A brand is mostly…', ['The logo', 'What people expect and feel', 'The price'], 1, 'The logo is a reminder of the promise.', 'what is branding'),
  L('biz-marketing', 'business', '📣', 'How marketing nudges choices', [
    'Social proof: we trust what others use (“1 million downloads”).',
    'Scarcity: “only 3 left” makes things feel more valuable.',
    'Knowing the tricks helps you pause and decide for yourself.',
  ], '“Only 2 left in stock!” uses…', ['Scarcity', 'Branding', 'Taxes'], 0, 'Making something feel rare pushes us to buy now.', 'scarcity marketing social proof'),
  L('biz-start', 'business', '🚀', 'Start a business small', [
    'Most businesses start by solving one problem for a few people, not with a big idea.',
    'Test before building: ask people if they’d pay, or sell a small version first.',
    'Young people often start with services: tutoring, pet sitting, editing videos, fixing bikes.',
  ], 'Best first step for a business idea?', ['Borrow money and build it all', 'Check if a few people would pay', 'Keep it secret'], 1, 'Real interest from real people beats a perfect plan.', 'minimum viable product'),
  L('biz-supply', 'business', '📦', 'Supply and demand', [
    'When many people want something and there isn’t much of it, the price goes up.',
    'When there’s lots of it and few want it, the price goes down.',
    'That’s why concert tickets cost more for famous artists and fruit is cheaper in season.',
  ], 'Strawberries are cheapest…', ['In winter', 'In their season', 'Always the same'], 1, 'In season there’s plenty, so prices drop.', 'supply and demand simple'),
  L('biz-sub', 'business', '🔄', 'Why everything is a subscription', [
    'Companies love subscriptions: steady money every month instead of one sale.',
    'Small monthly prices feel cheap, but €9.99 a month is about €120 a year.',
    'Check your subscriptions every few months and cancel what you don’t use.',
  ], 'A €8 monthly subscription costs about how much a year?', ['€8', '€96', '€800'], 1, '€8 × 12 = €96.', 'subscription economy'),
  L('biz-negotiate', 'business', '🤝', 'Negotiation basics', [
    'Know what you want and your walk-away point before you start.',
    'Ask open questions to learn what the other side needs.',
    'The first offer anchors the talk, so it often helps to make it (sensibly).',
  ], 'Before negotiating, you should know…', ['Your walk-away point', 'Nothing, just improvise', 'Only their name'], 0, 'Knowing your limit keeps you from a bad deal.', 'negotiation basics BATNA'),
  L('biz-customer', 'business', '💡', 'Customers buy results', [
    'People don’t want a drill, they want a hole in the wall.',
    'Good businesses describe the result for the customer, not the features.',
    '“Get fit in 20 minutes at home” sells better than “adjustable 5 kg dumbbells”.',
  ], 'Which ad focuses on the result?', ['“Laptop with 16 GB RAM”', '“Edit videos without lag”', '“Model X2000”'], 1, 'It tells you what you’ll be able to do.', 'jobs to be done'),
  L('biz-cashflow', 'business', '💸', 'Cash flow can sink a business', [
    'Cash flow is money actually coming in and going out, and when.',
    'A business can be profitable on paper but fail because customers pay late and bills are due now.',
    'That’s why businesses keep cash aside and chase late payments.',
  ], 'A business sells a lot but can’t pay rent this month. The problem is…', ['Branding', 'Cash flow', 'Too many customers'], 1, 'Money hasn’t arrived yet, but costs have.', 'cash flow vs profit'),
  L('biz-compound-skill', 'business', '🧠', 'Skills are an investment', [
    'A skill people will pay for (coding, design, selling, a trade) is an asset you carry everywhere.',
    'Like money, skills compound: each one makes the next easier to learn.',
    'An hour a day for a year is over 350 hours of practice.',
  ], 'An hour a day for a year is about…', ['36 hours', '365 hours', '3,650 hours'], 1, '365 days × 1 hour.', 'high income skills'),

  /* ---------------------------------------------------------------- tech */
  L('tech-ai', 'tech', '🤖', 'How AI chatbots work', [
    'AI chatbots learn patterns from a huge amount of text.',
    'When you ask something, they predict a likely next word, again and again, very fast.',
    'They can sound sure and still be wrong, so check important facts.',
  ], 'Why should you double-check an AI answer about a fact?', ['AIs never make mistakes', 'They can be confident and wrong', 'They only speak English'], 1, 'They predict likely text, which isn’t always true.', 'how large language models work'),
  L('tech-cyber', 'tech', '🔐', 'Cybersecurity in 3 habits', [
    'Use a different password for each important account (a password manager helps).',
    'Turn on two-step login, so a stolen password alone isn’t enough.',
    'Don’t click links in surprise messages asking you to log in. Open the app yourself instead.',
  ], 'Your password leaks. What protects you most?', ['Two-step login', 'A longer username', 'Dark mode'], 0, 'The thief still needs the second step.', 'two factor authentication'),
  L('tech-internet', 'tech', '🌐', 'How the internet moves your messages', [
    'Messages are cut into small packets that travel separately.',
    'Routers pass them along, often through cables under the sea, to the right address.',
    'At the end they’re put back together in order, in milliseconds.',
  ], 'How does data travel online?', ['In one big piece', 'In small packets', 'By satellite only'], 1, 'Packets travel separately and get reassembled.', 'how does the internet work packets'),
  L('tech-cpu', 'tech', '🧮', 'What a processor does', [
    'A processor (CPU) runs instructions: add, compare, move data.',
    'It does billions of these tiny steps every second.',
    'It’s made of billions of tiny switches called transistors.',
  ], 'What is a CPU made of?', ['Billions of tiny switches', 'Glass fibres', 'Batteries'], 0, 'Transistors switch on and off to compute.', 'how a CPU works transistors'),
  L('tech-cookies', 'tech', '🍪', 'What cookies on websites are', [
    'Cookies are small files a website saves in your browser.',
    'Some are useful (keeping you logged in), others track what you do across sites for ads.',
    'You can reject tracking cookies and the site still works.',
  ], 'Which cookie is usually needed?', ['The one that keeps you logged in', 'Ad tracking', 'None of them'], 0, 'Login cookies make the site work; ad ones are optional.', 'what are browser cookies'),
  L('tech-cloud', 'tech', '☁', 'What “the cloud” is', [
    'The cloud is just other people’s computers in big data centres.',
    'When you save a photo to the cloud, it’s stored on servers far away and copied for safety.',
    'That’s why you can reach it from any device, and why it needs a good password.',
  ], '“The cloud” is…', ['Real clouds storing data', 'Computers in data centres', 'Your phone’s memory'], 1, 'Servers in data centres, reached over the internet.', 'what is cloud computing'),
  L('tech-phishing', 'tech', '🎣', 'Spot a phishing message', [
    'Phishing messages pretend to be a bank, a delivery or a friend to steal your login.',
    'Signs: urgency, odd links, small spelling mistakes, “verify your account now”.',
    'Check the real address of a link before tapping, or open the app directly.',
  ], '“Your parcel is stuck, pay €1.99 here” from an unknown number is probably…', ['Real', 'Phishing', 'A gift'], 1, 'Small fake fees are a common trick to steal card details.', 'phishing examples'),
  L('tech-binary', 'tech', '0️⃣', 'Why computers use 0 and 1', [
    'Computers store everything as bits: 0 or 1, off or on.',
    '8 bits make a byte, enough for one letter.',
    'Photos, music and games are all just very long lists of 0s and 1s.',
  ], 'How many bits are in a byte?', ['2', '8', '100'], 1, '8 bits = 1 byte.', 'binary explained'),
  L('tech-gps', 'tech', '🛰', 'How GPS finds you', [
    'About 30 GPS satellites circle Earth, each sending the exact time.',
    'Your phone listens to at least four and measures how long each signal took.',
    'From those delays it works out where you are, to a few metres.',
  ], 'How many satellites does your phone need at least?', ['1', '4', '50'], 1, 'Four signals pin down your position and the time.', 'how GPS works'),
  L('tech-battery', 'tech', '🔋', 'Look after your phone battery', [
    'Phone batteries (lithium-ion) wear out a little with every charge cycle.',
    'Heat is their worst enemy: don’t charge under a pillow or in the sun.',
    'Keeping it roughly between 20% and 80% slows the wear.',
  ], 'What hurts a phone battery most?', ['Cold mornings', 'Heat', 'Dark mode'], 1, 'Heat speeds up the chemical wear.', 'lithium ion battery care'),

  /* ---------------------------------------------------------------- world */
  L('wld-bhutan', 'world', '🏔', 'A country that measures happiness', [
    'Bhutan, a small kingdom in the Himalayas, measures Gross National Happiness, not just money.',
    'It is carbon negative: its forests absorb more CO2 than the country produces.',
    'Over 70% of the country is covered in forest.',
  ], 'What is Bhutan known for measuring?', ['Gross National Happiness', 'The tallest buildings', 'Car sales'], 0, 'It measures well-being, not only wealth.', 'Bhutan Gross National Happiness'),
  L('wld-octopus', 'world', '🐙', 'Octopuses are strange and smart', [
    'An octopus has three hearts and blue blood.',
    'Most of its neurons are in its arms, which can taste and feel on their own.',
    'They can open jars, escape tanks and change colour in a blink.',
  ], 'How many hearts does an octopus have?', ['1', '3', '8'], 1, 'Three hearts, and blue blood.', 'octopus intelligence'),
  L('wld-iceland', 'world', '🌋', 'Iceland runs on Earth’s heat', [
    'Iceland sits on a crack between two tectonic plates, full of volcanoes and hot springs.',
    'It heats almost all its homes with geothermal energy from underground.',
    'Nearly all its electricity is renewable.',
  ], 'How does Iceland heat most homes?', ['Coal', 'Geothermal heat', 'Wood'], 1, 'Hot water from underground.', 'Iceland geothermal energy'),
  L('wld-japan-wabi', 'world', '🍵', 'Wabi-sabi', [
    'Wabi-sabi is a Japanese idea: beauty in things that are simple, old or imperfect.',
    'A cracked bowl can be repaired with gold (kintsugi), making the repair part of its story.',
    'It’s a nice way to look at mistakes too.',
  ], 'Kintsugi repairs broken pottery with…', ['Glue you can’t see', 'Gold', 'Tape'], 1, 'Gold lines show the repair proudly.', 'kintsugi wabi-sabi'),
  L('wld-amazon', 'world', '🌳', 'The Amazon rainforest', [
    'The Amazon is the biggest rainforest on Earth, spread over nine countries.',
    'About one in ten known species on Earth lives there.',
    'Its trees release so much water that they make their own rain clouds.',
  ], 'Roughly what share of known species lives in the Amazon?', ['1 in 1,000', '1 in 10', 'Half'], 1, 'About 10% of known species.', 'Amazon rainforest facts'),
  L('wld-languages', 'world', '🗣', 'How many languages there are', [
    'About 7,000 languages are spoken today.',
    'Around 40% of them are endangered, with few speakers left.',
    'Lithuanian is one of the oldest living Indo-European languages and close to ancient Sanskrit in places.',
  ], 'About how many languages are spoken in the world?', ['700', '7,000', '70,000'], 1, 'Around 7,000.', 'how many languages in the world'),
  L('wld-tardigrade', 'world', '🐻', 'The toughest animal', [
    'Tardigrades (“water bears”) are about half a millimetre long.',
    'They survive boiling, freezing, huge pressure and even open space by drying out.',
    'You can find them in moss in a park.',
  ], 'Where can you find tardigrades?', ['Only in labs', 'In moss', 'Only on Mars'], 1, 'They live in moss and lichen almost everywhere.', 'tardigrade facts'),
  L('wld-sahara', 'world', '🏜', 'The Sahara used to be green', [
    'Around 6,000–10,000 years ago, the Sahara had lakes, grass and hippos.',
    'Small changes in Earth’s orbit shifted the rains, and it dried out.',
    'Rock paintings there still show swimmers and cattle.',
  ], 'What did the Sahara look like 8,000 years ago?', ['The same desert', 'Green with lakes', 'Covered in ice'], 1, 'The “Green Sahara” had lakes and grassland.', 'Green Sahara period'),
  L('wld-bees', 'world', '🐝', 'Bees dance to give directions', [
    'Honeybees do a “waggle dance” to tell the hive where flowers are.',
    'The angle of the dance shows the direction compared to the sun.',
    'How long they waggle shows how far away it is.',
  ], 'What does the waggle dance tell other bees?', ['Where flowers are', 'That it’s raining', 'Who the queen is'], 0, 'Direction and distance to food.', 'bee waggle dance'),
  L('wld-ocean', 'world', '🌊', 'We know Mars better than our oceans', [
    'Most of the ocean floor has never been mapped in fine detail.',
    'The deepest point, the Mariana Trench, is about 11 km deep.',
    'Only a few dozen people have ever been down to its bottom.',
  ], 'About how deep is the Mariana Trench?', ['1 km', '11 km', '110 km'], 1, 'Around 11 km, deeper than Everest is tall.', 'Mariana Trench'),
  L('wld-time-zones', 'world', '🕐', 'Why time zones exist', [
    'Before trains, every town set its clock by the sun, so times differed a little everywhere.',
    'Railways needed one timetable, so standard time zones were agreed in the 1800s.',
    'China spans five old zones but uses one official time.',
  ], 'Why were time zones created?', ['For railway timetables', 'For the Olympics', 'For TV'], 0, 'Trains needed shared, predictable times.', 'history of time zones'),
  L('wld-diwali', 'world', '🪔', 'Diwali, the festival of lights', [
    'Diwali is celebrated by over a billion people, mostly in India and by Hindus, Sikhs and Jains.',
    'Homes are lit with small oil lamps (diyas) to celebrate light winning over darkness.',
    'Families clean their homes, share sweets and set off fireworks.',
  ], 'What do Diwali lamps stand for?', ['Light winning over darkness', 'The start of summer', 'A football win'], 0, 'Light over darkness, good over evil.', 'Diwali traditions'),

  /* ---------------------------------------------------------------- move */
  A('mv-walk-new', 'body', '🧭', 'Walk a street you’ve never walked', 'Pick a street, park or path near you that you’ve never been on and walk it, about 20 minutes.', 20),
  A('mv-stairs', 'body', '🪜', 'Stairs only today', 'Skip lifts and escalators all day. Every flight counts.', 10),
  A('mv-mobility', 'body', '🤸', '10-minute mobility', 'Slow neck rolls, shoulder circles, hip circles, a deep squat hold and a forward fold. 10 minutes, no rushing.', 10),
  A('mv-plank', 'body', '🧱', 'Plank ladder', 'Hold a plank 20 s, rest 20 s, then 30 s, 40 s and 30 s. Good form beats long holds.', 5),
  A('mv-dance', 'body', '🕺', 'Dance to three songs', 'Three songs you love, full volume, moving the whole time. Nobody’s watching.', 10),
  A('mv-sun', 'body', '☀', 'Morning light walk', 'Get outside within an hour of waking for 10 minutes. Morning light helps your sleep that night.', 10),
  A('mv-balance', 'body', '🦩', 'Balance challenge', 'Stand on one foot while brushing your teeth, then switch. Try it with eyes closed for 10 seconds.', 3),
  A('mv-squats', 'body', '🏋', '50 squats, any way', 'Do 50 bodyweight squats today. Split them into sets of 10 if you like.', 10),
  A('mv-bike', 'body', '🚲', 'Go somewhere by bike or on foot', 'One trip you’d normally make by car or bus: walk or cycle it instead.', 20),
  A('mv-stretch-screen', 'body', '🙆', 'Screen break stretches', 'Every hour you sit, stand up for one minute and stretch. Aim for five breaks today.', 5),
  A('mv-water-walk', 'body', '🥤', 'Refill walk', 'Fill a water bottle and walk to the furthest tap or shop to refill it once today.', 10),
  A('mv-skip', 'body', '🪢', 'Jump rope or jumping jacks', 'Five rounds of 1 minute on, 1 minute easy. No rope? Jumping jacks work.', 10),

  /* ---------------------------------------------------------------- people */
  A('soc-ask', 'social', '❓', 'Ask someone about their job', 'Ask a parent, neighbour or friend what their work is really like and what they wish they’d known at your age.', 10),
  A('soc-thank', 'social', '💌', 'Send a real thank-you', 'Message someone who helped you this year and say exactly what they did and why it mattered.', 5),
  A('soc-listen', 'social', '👂', 'Listen without fixing', 'In your next conversation, ask one follow-up question before sharing your own story.', 5),
  A('soc-call', 'social', '📞', 'Call instead of texting', 'Call one person you usually only text. Five minutes is enough.', 5),
  A('soc-compliment', 'social', '🌟', 'Give a specific compliment', 'Not “nice”, but specific: “The way you explained that made it click for me.”', 2),
  A('soc-cook-for', 'social', '🍲', 'Make something for someone', 'Make a snack, a drink or a meal for someone at home. Small counts.', 20),
  A('soc-help', 'social', '🙋', 'Offer help before you’re asked', 'Spot one thing someone near you is struggling with and offer to help.', 10),
  A('soc-name', 'social', '🪪', 'Learn one new name', 'Learn the name of someone you see often but never talk to (a cashier, coach, classmate) and use it.', 2),
  A('soc-old-friend', 'social', '🫂', 'Reconnect with an old friend', 'Message someone you haven’t talked to in months. Share a memory or ask how they are.', 5),
  A('soc-family-story', 'social', '👵', 'Ask for a family story', 'Ask an older relative about one moment from when they were your age.', 15),

  /* ---------------------------------------------------------------- create */
  A('cr-sketch', 'creative', '✏', 'Sketch something in front of you', 'Draw any object near you for 10 minutes: a shoe, a plant, your hand. Then take a photo of it.', 10, true),
  A('cr-photo-walk', 'creative', '📷', 'Photo walk: one colour', 'Walk for 15 minutes and photograph five things of the same colour. Share one as your proof.', 15, true),
  A('cr-recipe', 'creative', '🥣', 'Cook something new', 'Make a dish you’ve never made, even a simple one. Photo of the result.', 30, true),
  A('cr-write', 'creative', '📝', 'Write a 100-word story', 'Exactly 100 words, about anything. Write it on paper and photograph it.', 15, true),
  A('cr-build', 'creative', '🧩', 'Build something small', 'LEGO, cardboard, wood, code: build one tiny thing that didn’t exist an hour ago. Photo of it.', 30, true),
  A('cr-playlist', 'creative', '🎧', 'Make a playlist with a story', 'Ten songs in an order that tells a story or a mood. Screenshot it.', 15, true),
  A('cr-redesign', 'creative', '🖍', 'Redesign a logo', 'Pick a logo you see every day and draw your own better version. Photo of your sketch.', 15, true),
  A('cr-origami', 'creative', '🦢', 'Fold an origami figure', 'Look up a simple origami crane or frog and fold one. Photo of it.', 15, true),
  A('cr-plate', 'creative', '🍓', 'Make a plate look good', 'Arrange your next meal or snack like a restaurant would. Photo before you eat it.', 10, true),
  A('cr-handwrite', 'creative', '🖋', 'Write a quote in your best handwriting', 'Pick a line you like and write it as nicely as you can. Photo of it.', 10, true),

  /* ---------------------------------------------------------------- focus */
  A('fo-one-task', 'focus', '🎯', 'One task, no switching', 'Pick your most important task and work on only that for 25 minutes. Phone in another room.', 25),
  A('fo-inbox', 'focus', '📥', 'Brain dump', 'Write down everything on your mind for 5 minutes, then circle the one thing that matters most today.', 5),
  A('fo-plan-tomorrow', 'focus', '🗓', 'Plan tomorrow tonight', 'Before bed, write tomorrow’s top three tasks and when you’ll do them.', 5),
  A('fo-notif', 'focus', '🔕', 'Turn off five notifications', 'Go into your phone settings and switch off notifications for five apps you don’t need pinging you.', 5),
  A('fo-learn-skill', 'focus', '📚', '20 minutes on a skill', 'Spend 20 focused minutes on a skill you want to be paid for one day: coding, design, a language, an instrument.', 20),
  A('fo-review', 'focus', '🔁', 'Teach it back', 'Explain something you learned this week out loud in 2 minutes, as if to a younger kid.', 5),
  A('fo-screen', 'focus', '📵', 'Two hours offline', 'Two hours in a row with no social apps. Notice what you do instead.', 30),
  A('fo-goal', 'focus', '🏁', 'Write one goal for this month', 'One clear goal with a number and a date, like “Read 2 books by the 31st”.', 5),
  A('fo-tidy-files', 'focus', '🗂', 'Clean your downloads folder', 'Delete or sort everything in your downloads or screenshots. 10 minutes.', 10),
  A('fo-wait', 'focus', '⏸', 'The 24-hour rule', 'Next time you want to buy something you didn’t plan, wait 24 hours first. Note it down today.', 2),

  /* ---------------------------------------------------------------- home */
  A('hm-desk', 'home', '🧹', 'Reset your desk', 'Clear everything off, wipe it, put back only what you use. Photo of the result.', 10, true),
  A('hm-bag', 'home', '🎒', 'Empty and repack your bag', 'Take everything out, throw away the rubbish, pack only what you need. Photo of it.', 5, true),
  A('hm-drawer', 'home', '🗄', 'Sort one drawer', 'One drawer only: out, sort, back in. Photo of it after.', 10, true),
  A('hm-clothes', 'home', '👕', 'Five clothes to give away', 'Find five pieces you don’t wear and put them in a bag to donate or sell. Photo of the pile.', 15, true),
  A('hm-fix', 'home', '🔧', 'Fix one small thing', 'A loose screw, a squeaky door, a broken zip. Look up how if needed. Photo of the fix.', 20, true),
  A('hm-plant', 'home', '🪴', 'Care for a plant', 'Water, clean the leaves or repot one plant at home. Photo of it.', 10, true),

  // 2026-12-02: about 120 more, including the new Skills category (data/discoverMore.ts).
  ...DISCOVER_MORE,
  ...DISCOVER_USEFUL,
];

export function discoverById(id: string | undefined): DiscoverQuest | undefined {
  return id ? DISCOVER.find((d) => d.id === id) : undefined;
}
