/**
 * Daily knowledge card (2026-12-01): one short, true, useful thing a day. Not quotes: each card is
 * a fact plus why it matters to you. Shown on Today and at the desk in your room.
 *
 * Kept checkable and plainly worded. Numbers are rounded the way a good encyclopedia rounds them.
 */
export interface KnowledgeCard {
  id: string;
  topic: 'money' | 'mind' | 'body' | 'science' | 'history' | 'nature' | 'tech' | 'space' | 'work';
  icon: string;
  fact: string;
  why: string;
}

export const TOPIC_LABEL: Record<KnowledgeCard['topic'], string> = {
  money: 'Money',
  mind: 'Mind',
  body: 'Body',
  science: 'Science',
  history: 'History',
  nature: 'Nature',
  tech: 'Tech',
  space: 'Space',
  work: 'Work',
};

export const KNOWLEDGE: KnowledgeCard[] = [
  { id: 'k-rule72', topic: 'money', icon: '📈', fact: 'The rule of 72: divide 72 by a yearly return to see roughly how many years it takes money to double. At 8% a year, that is about 9 years.', why: 'It makes compound growth easy to feel. Starting young gives you more doublings.' },
  { id: 'k-inflation', topic: 'money', icon: '🛒', fact: 'With 3% inflation a year, prices roughly double in about 24 years. Cash under a mattress quietly buys less every year.', why: 'Saving is step one. Putting savings somewhere that grows is step two.' },
  { id: 'k-emergency', topic: 'money', icon: '🛟', fact: 'Many planners suggest an emergency fund of 3 to 6 months of basic costs before taking investing risks.', why: 'A cushion stops a surprise bill from turning into debt.' },
  { id: 'k-fees', topic: 'money', icon: '🧾', fact: 'A 1% yearly fee sounds small, but over 30 years it can eat around a quarter of what an investment would have grown to.', why: 'Low-cost index funds win partly because they cost so little.' },
  { id: 'k-latte', topic: 'money', icon: '☕', fact: 'Spending 3 a day on something is about 1,100 a year. Small repeated costs add up more than one big purchase.', why: 'Check your subscriptions and daily habits first when you want to save.' },
  { id: 'k-payyourself', topic: 'money', icon: '🐷', fact: '"Pay yourself first" means moving savings out on payday, before you spend, instead of saving what is left at the end.', why: 'Automatic beats willpower. What you never see, you don’t miss.' },
  { id: 'k-interest-card', topic: 'money', icon: '💳', fact: 'Credit card interest is often 20% a year or more. Paying only the minimum can make a small purchase cost double over time.', why: 'If you use a card, pay the full balance every month.' },
  { id: 'k-diversify', topic: 'money', icon: '🧺', fact: 'Diversifying means spreading money over many companies and countries, so one failure can’t sink everything.', why: 'An index fund holds hundreds of companies in one go.' },
  { id: 'k-skills', topic: 'money', icon: '🛠', fact: 'For most people, the biggest money lever early in life is income from skills, not picking investments.', why: 'Learning a skill people pay for is an investment that compounds too.' },
  { id: 'k-anchoring', topic: 'mind', icon: '⚓', fact: 'Anchoring: the first number you see pulls your judgement. A "was 200, now 120" tag makes 120 feel cheap.', why: 'Ask "would I pay this if I had never seen the old price?"' },
  { id: 'k-spacing', topic: 'mind', icon: '🧠', fact: 'Spaced repetition: reviewing something after a day, then a few days, then a week, helps memory far more than cramming once.', why: 'Short reviews spread over time beat one long session before a test.' },
  { id: 'k-testing', topic: 'mind', icon: '✍️', fact: 'The testing effect: trying to recall something (quizzing yourself) makes it stick better than re-reading it.', why: 'Close the book and explain it from memory, then check.' },
  { id: 'k-2min', topic: 'mind', icon: '⏱', fact: 'Starting is the hardest part. Committing to just 2 minutes of a task often gets you going for much longer.', why: 'Make the first step tiny when you are stuck.' },
  { id: 'k-sleep-memory', topic: 'mind', icon: '😴', fact: 'During sleep the brain replays and stores what you learned that day. Pulling an all-nighter weakens memory of it.', why: 'Sleep is part of studying, not time taken away from it.' },
  { id: 'k-switch', topic: 'mind', icon: '🔀', fact: 'Switching between tasks has a cost: after an interruption it can take minutes to get fully back into deep work.', why: 'Put the phone in another room for focus blocks.' },
  { id: 'k-dunning', topic: 'mind', icon: '🪞', fact: 'Beginners often feel more sure of themselves than experts. The more you learn, the more you see what you don’t know yet.', why: 'Feeling unsure while learning is a good sign, not a bad one.' },
  { id: 'k-habit-cue', topic: 'mind', icon: '🔗', fact: 'Habits stick better when tied to a cue you already have: "after I brush my teeth, I do 10 push-ups".', why: 'Attach new habits to old ones instead of relying on memory.' },
  { id: 'k-walk-think', topic: 'body', icon: '🚶', fact: 'A Stanford study found people came up with more creative ideas while walking than while sitting.', why: 'Stuck on a problem? Take it for a walk.' },
  { id: 'k-water', topic: 'body', icon: '💧', fact: 'Even mild dehydration can make concentration and mood worse.', why: 'A glass of water is the cheapest focus boost there is.' },
  { id: 'k-muscle', topic: 'body', icon: '💪', fact: 'Muscles grow during recovery after training, not during the workout itself. Rest and protein are part of getting stronger.', why: 'Rest days are part of the plan.' },
  { id: 'k-sunlight', topic: 'body', icon: '☀️', fact: 'Morning daylight helps set your body clock, which makes it easier to feel sleepy at night.', why: 'A few minutes outside in the morning can improve your sleep.' },
  { id: 'k-heart', topic: 'body', icon: '❤️', fact: 'Your heart beats around 100,000 times a day, pumping blood through tens of thousands of kilometres of blood vessels.', why: 'Regular cardio makes each beat stronger, so the heart works less at rest.' },
  { id: 'k-bones', topic: 'body', icon: '🦴', fact: 'Bones are living tissue. Your skeleton is slowly rebuilt over the years, and weight-bearing exercise makes bones denser.', why: 'Running, jumping and lifting help your bones, not just muscles.' },
  { id: 'k-honey', topic: 'science', icon: '🍯', fact: 'Honey hardly ever goes bad: it has very little water and is acidic, so most microbes can’t grow in it.', why: 'Low water is the same trick behind dried food and salted fish.' },
  { id: 'k-banana', topic: 'science', icon: '🍌', fact: 'Bananas are slightly radioactive because they contain potassium, a tiny part of which is the radioactive potassium-40. It is harmless.', why: 'Radiation is everywhere in small doses. The dose is what matters.' },
  { id: 'k-glass', topic: 'science', icon: '🔍', fact: 'Old church windows are thicker at the bottom because of how glass was made then, not because glass flows over time.', why: 'A neat story isn’t always the true one. Check the evidence.' },
  { id: 'k-water-expand', topic: 'science', icon: '🧊', fact: 'Water expands when it freezes, which is why ice floats and why frozen pipes can burst.', why: 'Floating ice keeps lakes liquid underneath, so fish survive winter.' },
  { id: 'k-lightning', topic: 'science', icon: '⚡', fact: 'Light travels about a million times faster than sound. Count seconds between flash and thunder and divide by 3 to get the distance in km.', why: 'If the count is under 30 seconds, go inside.' },
  { id: 'k-atoms', topic: 'science', icon: '⚛️', fact: 'Atoms are mostly empty space: if the nucleus were a marble, the atom would be about the size of a football stadium.', why: 'Things feel solid because of electric forces, not because atoms are packed.' },
  { id: 'k-dna', topic: 'science', icon: '🧬', fact: 'If you stretched out the DNA in one of your cells, it would be about 2 metres long.', why: 'It fits because it is wound up very tightly, like thread on a spool.' },
  { id: 'k-printing', topic: 'history', icon: '📜', fact: 'Gutenberg’s printing press (around 1450) made books cheap enough to spread ideas across Europe within decades.', why: 'Cheaper sharing of knowledge changes the world. The internet did it again.' },
  { id: 'k-cleopatra', topic: 'history', icon: '🏺', fact: 'Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid of Giza.', why: 'Ancient history is longer than it feels.' },
  { id: 'k-oxford', topic: 'history', icon: '🎓', fact: 'Teaching at the University of Oxford goes back to around 1096, centuries before the Aztec city of Tenochtitlan was founded (1325).', why: 'History happened in parallel in different places, not one after another.' },
  { id: 'k-vilnius', topic: 'history', icon: '🏰', fact: 'Vilnius was first named in writing in 1323, in letters by Grand Duke Gediminas inviting merchants and craftsmen to come.', why: 'Cities grow when they welcome people who build things.' },
  { id: 'k-penicillin', topic: 'history', icon: '🧫', fact: 'Penicillin was found in 1928 when Alexander Fleming noticed mould had killed bacteria on a dish he had left out.', why: 'Noticing something odd and asking why can change everything.' },
  { id: 'k-tulip', topic: 'history', icon: '🌷', fact: 'In the 1630s Dutch tulip bulbs briefly sold for huge prices before the market crashed. It is an early famous example of a price bubble.', why: 'When people buy only because prices are rising, be careful.' },
  { id: 'k-octopus', topic: 'nature', icon: '🐙', fact: 'An octopus has three hearts and blue blood, and most of its neurons are in its arms.', why: 'Intelligence can look very different from ours.' },
  { id: 'k-trees', topic: 'nature', icon: '🌳', fact: 'One big tree can release hundreds of litres of water into the air on a hot day, cooling the area around it.', why: 'That’s why parks feel cooler than streets in summer.' },
  { id: 'k-bees', topic: 'nature', icon: '🐝', fact: 'Honeybees tell each other where flowers are with a "waggle dance" that shows direction and distance.', why: 'Clear communication makes a team far stronger than its members alone.' },
  { id: 'k-crow', topic: 'nature', icon: '🐦‍⬛', fact: 'Crows can recognise individual human faces and remember people who treated them badly for years.', why: 'Animal minds are sharper than we usually give them credit for.' },
  { id: 'k-tardigrade', topic: 'nature', icon: '🔬', fact: 'Tardigrades, tiny "water bears", can survive drying out, freezing, and even the vacuum of space by going into a dormant state.', why: 'Pausing to survive hard times is a strategy, not a weakness.' },
  { id: 'k-elephant', topic: 'nature', icon: '🐘', fact: 'Elephants can sense rumbles through the ground with their feet and trunks, picking up calls from far away.', why: 'There is more to hear than our ears catch.' },
  { id: 'k-password', topic: 'tech', icon: '🔐', fact: 'A long passphrase of four random words is usually much harder to crack than a short password with symbols.', why: 'Length beats cleverness. Use a password manager for the rest.' },
  { id: 'k-2fa', topic: 'tech', icon: '📲', fact: 'Two-step login (2FA) blocks the large majority of account takeovers, even when a password leaks.', why: 'Turn it on for email first: it is the key to every other account.' },
  { id: 'k-phish', topic: 'tech', icon: '🎣', fact: 'Phishing messages often create urgency ("your account closes today") to make you click before you think.', why: 'Urgent and asking for a login? Open the app yourself instead of the link.' },
  { id: 'k-binary', topic: 'tech', icon: '💾', fact: 'Computers store everything, from photos to songs, as long lists of 0s and 1s.', why: 'Simple building blocks, combined cleverly, can make anything.' },
  { id: 'k-moore', topic: 'tech', icon: '🔧', fact: 'For decades, the number of transistors on a chip roughly doubled every two years. That is why phones today beat old supercomputers.', why: 'Steady doubling looks slow at first, then changes everything.' },
  { id: 'k-email', topic: 'tech', icon: '✉️', fact: 'The first networked email was sent in 1971 by Ray Tomlinson, who picked the @ sign to separate the user from the computer.', why: 'Small design choices can last for generations.' },
  { id: 'k-sun-light', topic: 'space', icon: '🌞', fact: 'Sunlight takes about 8 minutes to reach Earth. You always see the Sun as it was 8 minutes ago.', why: 'Looking far away means looking back in time.' },
  { id: 'k-iss', topic: 'space', icon: '🛰', fact: 'The International Space Station circles Earth about every 90 minutes, so astronauts see around 16 sunrises a day.', why: 'You can spot it from the ground: it looks like a fast, bright star.' },
  { id: 'k-venus', topic: 'space', icon: '🪐', fact: 'A day on Venus (one spin) is longer than its year (one orbit round the Sun).', why: 'Rules that feel universal on Earth often aren’t.' },
  { id: 'k-footprints', topic: 'space', icon: '👣', fact: 'The astronauts’ footprints on the Moon will likely last for a very long time, because there is no wind or rain there.', why: 'What you build where nothing erodes it lasts.' },
  { id: 'k-stars', topic: 'space', icon: '✨', fact: 'There are more stars in the observable universe than grains of sand on all of Earth’s beaches, by most estimates.', why: 'Big numbers are easier to grasp with a comparison.' },
  { id: 'k-pareto', topic: 'work', icon: '📊', fact: 'The 80/20 rule: often a small share of efforts brings most of the results. It is a rough pattern, not an exact law.', why: 'Find the few tasks that matter most and do those first.' },
  { id: 'k-feedback', topic: 'work', icon: '🗣', fact: 'Asking "what is one thing I could do better?" gets more useful answers than "any feedback?"', why: 'Specific questions get specific help.' },
  { id: 'k-deliberate', topic: 'work', icon: '🎯', fact: 'Deliberate practice means working on what you can’t do yet, with quick feedback. Just repeating what you can already do improves little.', why: 'Practise at the edge of your skill.' },
  { id: 'k-compound-skills', topic: 'work', icon: '🧩', fact: 'Being good (not the best) at two or three skills that rarely go together can make you rare and valuable.', why: 'Coding plus design, or sales plus writing: combos stand out.' },
  { id: 'k-write', topic: 'work', icon: '📝', fact: 'Writing a plan down makes you more likely to follow it, especially when it says when and where you will do it.', why: '"I will run at 7 in the park" beats "I will run more".' },
  { id: 'k-customer', topic: 'work', icon: '🤝', fact: 'Most small businesses start by solving a problem for people the founder already knows.', why: 'Look for annoying problems around you. That’s where ideas hide.' },
  { id: 'k-negotiate', topic: 'work', icon: '💬', fact: 'In a negotiation, the one who knows their walk-away option is calmer and usually gets a better deal.', why: 'Before asking for more, know what you will do if the answer is no.' },
];

const byId = new Map(KNOWLEDGE.map((k) => [k.id, k]));
export const knowledgeById = (id: string | undefined): KnowledgeCard | undefined => (id ? byId.get(id) : undefined);
