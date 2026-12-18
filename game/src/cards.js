// Emberfall Court — the card pool, the two decks, and the court of rivals.
//
// Every card is original to this game. A card is either a minion that takes
// a seat on the board (cost / attack / health, plus at most one keyword) or
// a spell that resolves once and is gone. Keywords:
//   guard — enemies must attack this minion before anything behind it
//   swift — may attack on the turn it is played
//   ward  — the first damage it would take is prevented, then ward breaks
//   drain — damage it deals also heals its hero
//   venom — any damage it deals to a minion destroys that minion
//   rally — when played, your other minions gain +1 attack (battlecry)
//   draw  — when played, draw a card (battlecry)

export const KEYWORDS = {
  guard: { label: 'Guard', text: 'Enemies must attack this first.' },
  swift: { label: 'Swift', text: 'Can attack the turn it is played.' },
  ward: { label: 'Ward', text: 'Prevents the first damage it takes.' },
  drain: { label: 'Drain', text: 'Damage dealt heals your hero.' },
  venom: { label: 'Venom', text: 'Destroys any minion it damages.' },
  rally: { label: 'Rally', text: 'Battlecry: your other minions gain +1 attack.' },
  draw: { label: 'Insight', text: 'Battlecry: draw a card.' },
};

const M = (id, name, cost, atk, hp, kw, house, art, flavor) =>
  ({ id, name, cost, atk, hp, kw: kw || null, house, art, flavor, kind: 'minion' });
const S = (id, name, cost, effect, amount, house, art, flavor, text) =>
  ({ id, name, cost, effect, amount, house, art, flavor, text, kind: 'spell' });

// Houses colour the card frame and the sigil in the art window.
export const HOUSES = {
  ember: { name: 'Ember', sigil: '✦', hue: '#e25822' },
  tide: { name: 'Tide', sigil: '☾', hue: '#2e7fb8' },
  thorn: { name: 'Thorn', sigil: '♜', hue: '#4d9e57' },
  gild: { name: 'Gild', sigil: '♛', hue: '#c9a227' },
  ash: { name: 'Ash', sigil: '☠', hue: '#8d7fb8' },
};

export const CARDS = {};
function def(card) { CARDS[card.id] = card; return card; }

// --- Ember: fast, hot, fragile -------------------------------------------
def(M('cinder-imp', 'Cinder Imp', 1, 2, 1, null, 'ember', 'imp', 'It giggles when things catch.'));
def(M('spark-runner', 'Spark Runner', 2, 3, 2, 'swift', 'ember', 'runner', 'Arrives before the echo of the bell.'));
def(M('forge-hound', 'Forge Hound', 3, 4, 3, null, 'ember', 'hound', 'Fed on slag and old horseshoes.'));
def(M('ember-knight', 'Ember Knight', 4, 5, 4, null, 'ember', 'knight', 'His oath is written in soot.'));
def(M('pyre-herald', 'Pyre Herald', 5, 5, 5, 'rally', 'ember', 'herald', 'The court rises when she calls.'));
def(M('cinder-dragon', 'Cinder Dragon', 8, 8, 8, null, 'ember', 'dragon', 'The last argument of the Ember house.'));
def(S('kindle', 'Kindle', 1, 'damage', 2, 'ember', 'flame', 'A small fire, politely applied.', 'Deal 2 damage to any target.'));
def(S('wildfire', 'Wildfire Waltz', 4, 'damageAllEnemyMinions', 2, 'ember', 'wildfire', 'Everyone dances. Nobody leads.', 'Deal 2 damage to all enemy minions.'));

// --- Tide: patient, warded, drawing --------------------------------------
def(M('mist-acolyte', 'Mist Acolyte', 2, 2, 3, 'draw', 'tide', 'acolyte', 'She reads tomorrow in the fog.'));
def(M('tide-warden', 'Tide Warden', 3, 2, 5, 'guard', 'tide', 'warden', 'The harbour wall, given a name.'));
def(M('glass-siren', 'Glass Siren', 4, 4, 4, 'ward', 'tide', 'siren', 'Her song is a window that cuts.'));
def(M('deep-leviathan', 'Deep Leviathan', 7, 7, 9, 'guard', 'tide', 'leviathan', 'It surfaces only for verdicts.'));
def(S('undertow', 'Undertow', 2, 'damage', 3, 'tide', 'wave', 'The sea keeps what it catches.', 'Deal 3 damage to any target.'));
def(S('second-tide', 'Second Tide', 3, 'draw', 2, 'tide', 'tidepool', 'What went out comes back richer.', 'Draw 2 cards.'));

// --- Thorn: sturdy guards and venom ---------------------------------------
def(M('briar-squire', 'Briar Squire', 1, 1, 3, 'guard', 'thorn', 'squire', 'Small shield, enormous stubbornness.'));
def(M('thorn-stalker', 'Thorn Stalker', 3, 2, 2, 'venom', 'thorn', 'stalker', 'One scratch is the whole sentence.'));
def(M('oakheart', 'Oakheart Elder', 5, 4, 8, 'guard', 'thorn', 'oak', 'Older than the court. Unimpressed.'));
def(M('briar-queen', 'Briar Queen', 6, 6, 6, 'rally', 'thorn', 'queen', 'Every hedge in the kingdom bows.'));
def(S('mend', 'Mend the Hedge', 2, 'heal', 6, 'thorn', 'leaf', 'Green things forgive quickly.', 'Restore 6 health to your hero.'));
def(S('overgrow', 'Overgrow', 3, 'buffAll', 1, 'thorn', 'vines', 'The garden votes with its teeth.', 'Your minions gain +1/+1.'));

// --- Gild: expensive, draining, proud -------------------------------------
def(M('coin-duelist', 'Coin Duelist', 2, 3, 2, null, 'gild', 'duelist', 'Heads you lose. Tails, also.'));
def(M('vault-keeper', 'Vault Keeper', 4, 3, 6, 'guard', 'gild', 'keeper', 'She counts heartbeats like interest.'));
def(M('gilded-vampire', 'Gilded Vampire', 5, 4, 5, 'drain', 'gild', 'vampire', 'Aristocracy, distilled.'));
def(M('sun-crowned', 'The Sun-Crowned', 9, 9, 9, 'ward', 'gild', 'suncrown', 'Look up and be judged.'));
def(S('tithe', 'The Tithe', 2, 'drainSpell', 3, 'gild', 'coin', 'Everyone pays. Some pay twice.', 'Deal 3 damage to the enemy hero. Heal 3.'));
def(S('coronation', 'Coronation', 4, 'buffOne', 3, 'gild', 'crown', 'A crown is just armour for the head.', 'Give a friendly minion +3/+3.'));

// --- Ash: the rivals' house, spiteful tricks ------------------------------
def(M('ash-rat', 'Ash Rat', 1, 2, 1, 'swift', 'ash', 'rat', 'It nests in yesterday\'s fire.'));
def(M('grave-lantern', 'Grave Lantern', 2, 1, 4, 'draw', 'ash', 'lantern', 'It shows you the way down.'));
def(M('hollow-saint', 'Hollow Saint', 4, 4, 5, 'drain', 'ash', 'saint', 'Prayers go in. Nothing comes back.'));
def(M('widow-of-ash', 'Widow of Ash', 6, 6, 5, 'venom', 'ash', 'widow', 'She mourns professionally.'));
def(M('the-pale-judge', 'The Pale Judge', 8, 7, 10, 'guard', 'ash', 'judge', 'The court\'s final, silent vote.'));
def(S('cold-verdict', 'Cold Verdict', 3, 'damage', 4, 'ash', 'gavel', 'No appeal. No warmth.', 'Deal 4 damage to any target.'));
def(S('ashen-rain', 'Ashen Rain', 5, 'damageAllEnemyMinions', 3, 'ash', 'rain', 'The sky remembers every fire.', 'Deal 3 damage to all enemy minions.'));

// The player's deck: a balanced 30 across Ember, Tide, Thorn and Gild.
export const PLAYER_DECK = [
  'cinder-imp', 'cinder-imp', 'briar-squire', 'briar-squire',
  'spark-runner', 'spark-runner', 'mist-acolyte', 'mist-acolyte',
  'coin-duelist', 'coin-duelist', 'kindle', 'kindle',
  'forge-hound', 'forge-hound', 'tide-warden', 'tide-warden',
  'thorn-stalker', 'undertow', 'undertow', 'mend',
  'ember-knight', 'ember-knight', 'glass-siren', 'vault-keeper',
  'pyre-herald', 'gilded-vampire', 'overgrow', 'wildfire',
  'briar-queen', 'cinder-dragon',
];

// The court: five rivals, each with a face, a temper, and a deck that
// leans harder on Ash the deeper you climb. `skill` is how rarely the AI
// makes a sloppy move (1 = never); `hp` and `hand` tune the opening.
export const RIVALS = [
  {
    id: 'pip', name: 'Pip the Page', title: 'Keeper of the Candles',
    face: 'page', hp: 24, skill: 0.45, taunt: 'I polished every candlestick for this!',
    deck: [
      'ash-rat', 'ash-rat', 'cinder-imp', 'briar-squire', 'grave-lantern',
      'spark-runner', 'coin-duelist', 'kindle', 'mist-acolyte', 'forge-hound',
      'tide-warden', 'undertow', 'thorn-stalker', 'ember-knight', 'mend',
      'glass-siren', 'vault-keeper', 'pyre-herald', 'wildfire', 'briar-queen',
    ],
  },
  {
    id: 'marlowe', name: 'Marlowe Vane', title: 'The Coin Countess',
    face: 'countess', hp: 28, skill: 0.65, taunt: 'Your defeat is already itemised.',
    deck: [
      'coin-duelist', 'coin-duelist', 'ash-rat', 'grave-lantern', 'grave-lantern',
      'spark-runner', 'mist-acolyte', 'tithe', 'tithe', 'forge-hound',
      'vault-keeper', 'vault-keeper', 'thorn-stalker', 'ember-knight',
      'hollow-saint', 'coronation', 'gilded-vampire', 'gilded-vampire',
      'cold-verdict', 'pyre-herald', 'wildfire', 'briar-queen', 'sun-crowned',
    ],
  },
  {
    id: 'sister', name: 'Sister Bell', title: 'Voice of the Deep',
    face: 'sister', hp: 30, skill: 0.8, taunt: 'The tide has already decided.',
    deck: [
      'mist-acolyte', 'mist-acolyte', 'grave-lantern', 'briar-squire',
      'tide-warden', 'tide-warden', 'undertow', 'undertow', 'second-tide',
      'glass-siren', 'glass-siren', 'thorn-stalker', 'vault-keeper',
      'hollow-saint', 'hollow-saint', 'cold-verdict', 'mend', 'overgrow',
      'oakheart', 'gilded-vampire', 'ashen-rain', 'deep-leviathan', 'widow-of-ash',
    ],
  },
  {
    id: 'general', name: 'General Bramble', title: 'The Hedge Commander',
    face: 'general', hp: 32, skill: 0.9, taunt: 'My hedges have buried better duelists.',
    deck: [
      'briar-squire', 'briar-squire', 'ash-rat', 'spark-runner', 'grave-lantern',
      'thorn-stalker', 'thorn-stalker', 'tide-warden', 'forge-hound',
      'ember-knight', 'vault-keeper', 'overgrow', 'overgrow', 'hollow-saint',
      'oakheart', 'oakheart', 'cold-verdict', 'pyre-herald', 'briar-queen',
      'briar-queen', 'widow-of-ash', 'ashen-rain', 'the-pale-judge',
    ],
  },
  {
    id: 'queen', name: 'The Ashen Queen', title: 'Sovereign of Emberfall',
    face: 'ashqueen', hp: 36, skill: 1.0, taunt: 'Kneel, or burn. The court enjoys both.',
    deck: [
      'ash-rat', 'ash-rat', 'grave-lantern', 'spark-runner', 'mist-acolyte',
      'kindle', 'tithe', 'thorn-stalker', 'forge-hound', 'tide-warden',
      'undertow', 'ember-knight', 'glass-siren', 'hollow-saint', 'hollow-saint',
      'cold-verdict', 'cold-verdict', 'gilded-vampire', 'pyre-herald',
      'widow-of-ash', 'ashen-rain', 'cinder-dragon', 'the-pale-judge', 'sun-crowned',
    ],
  },
];

// Difficulty nudges rival health and how sharply the AI plays.
export const DIFFICULTIES = {
  gentle: { label: 'Gentle', hpDelta: -4, skillDelta: -0.25 },
  courtly: { label: 'Courtly', hpDelta: 0, skillDelta: 0 },
  ruthless: { label: 'Ruthless', hpDelta: 5, skillDelta: 0.15 },
};

export function cardText(card) {
  if (card.kind === 'spell') return card.text;
  return card.kw ? `${KEYWORDS[card.kw].label}. ${KEYWORDS[card.kw].text}` : card.flavor;
}
