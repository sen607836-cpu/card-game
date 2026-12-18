// Emberfall Court — the rules engine. Pure state transitions, no DOM:
// the UI renders whatever this returns, and the self-test drives it
// directly. Every mutating call appends human-readable events to
// state.log and returns the list of things that just happened, so the
// UI can animate damage numbers, deaths and draws in order.

import { CARDS } from './cards.js';

export const MAX_BOARD = 5;
export const MAX_HAND = 8;
export const MAX_ENERGY = 10;

let uidCounter = 1;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(ids, rng) {
  const deck = ids.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function makeSide(deckIds, hp, rng) {
  return {
    hp, maxHp: hp,
    deck: shuffled(deckIds, rng),
    hand: [], board: [],
    energy: 0, maxEnergy: 0,
    fatigue: 0,
  };
}

// A fresh duel. The player opens with 3 cards, the rival with 4 (the
// second seat's compensation). Neither side has taken a turn yet;
// call beginTurn(state, 'player') to start.
export function newDuel({ playerDeck, rivalDeck, rivalHp, playerHp = 30, seed = 1 }) {
  const rng = mulberry32(seed);
  const state = {
    rng,
    turn: 0,
    active: null,
    winner: null,
    player: makeSide(playerDeck, playerHp, rng),
    rival: makeSide(rivalDeck, rivalHp, rng),
    log: [],
    stats: { damageDealt: 0, cardsPlayed: 0, minionsSlain: 0 },
  };
  drawCards(state, 'player', 3, []);
  drawCards(state, 'rival', 4, []);
  return state;
}

export const other = (side) => (side === 'player' ? 'rival' : 'player');

export function drawCards(state, side, count, events) {
  const s = state[side];
  for (let i = 0; i < count; i++) {
    if (s.deck.length === 0) {
      s.fatigue += 1;
      damageHero(state, side, s.fatigue, events, 'fatigue');
      events.push({ type: 'fatigue', side, amount: s.fatigue });
      continue;
    }
    const id = s.deck.pop();
    if (s.hand.length >= MAX_HAND) {
      events.push({ type: 'burn', side, cardId: id });
    } else {
      s.hand.push(id);
      events.push({ type: 'draw', side, cardId: id });
    }
  }
}

export function beginTurn(state, side) {
  const events = [];
  if (state.winner) return events;
  state.active = side;
  if (side === 'player') state.turn += 1;
  const s = state[side];
  s.maxEnergy = Math.min(MAX_ENERGY, s.maxEnergy + 1);
  s.energy = s.maxEnergy;
  for (const m of s.board) m.canAttack = true;
  drawCards(state, side, 1, events);
  checkWinner(state, events);
  return events;
}

export function legalTargets(state, side) {
  // What `side`'s minions may attack: guards first, otherwise everything.
  const foe = state[other(side)];
  const guards = foe.board.filter((m) => m.kw === 'guard');
  if (guards.length) return guards.map((m) => ({ kind: 'minion', uid: m.uid }));
  return [
    ...foe.board.map((m) => ({ kind: 'minion', uid: m.uid })),
    { kind: 'hero', side: other(side) },
  ];
}

export function canPlay(state, side, handIndex) {
  if (state.winner || state.active !== side) return false;
  const s = state[side];
  const card = CARDS[s.hand[handIndex]];
  if (!card || card.cost > s.energy) return false;
  if (card.kind === 'minion' && s.board.length >= MAX_BOARD) return false;
  if (card.effect === 'buffOne' && s.board.length === 0) return false;
  return true;
}

// Does this card need a chosen target before it resolves?
export function needsTarget(card) {
  return card.kind === 'spell' && (card.effect === 'damage' || card.effect === 'buffOne');
}

function summon(state, side, card, events) {
  const s = state[side];
  const minion = {
    uid: uidCounter++,
    cardId: card.id, name: card.name, house: card.house, art: card.art,
    atk: card.atk, hp: card.hp, maxHp: card.hp,
    kw: card.kw, warded: card.kw === 'ward',
    canAttack: card.kw === 'swift',
    justPlayed: true,
  };
  s.board.push(minion);
  events.push({ type: 'summon', side, uid: minion.uid, cardId: card.id });
  if (card.kw === 'rally') {
    for (const m of s.board) if (m.uid !== minion.uid) m.atk += 1;
    events.push({ type: 'rally', side, uid: minion.uid });
  }
  if (card.kw === 'draw') drawCards(state, side, 1, events);
  return minion;
}

function damageHero(state, side, amount, events, source) {
  const s = state[side];
  s.hp -= amount;
  if (side === 'rival') state.stats.damageDealt += amount;
  events.push({ type: 'heroDamage', side, amount, source: source || null });
}

function healHero(state, side, amount, events) {
  const s = state[side];
  const healed = Math.min(amount, s.maxHp - s.hp);
  s.hp += healed;
  events.push({ type: 'heroHeal', side, amount: healed });
}

// Damage to a minion, honouring ward and venom. Returns true if it died.
function damageMinion(state, ownerSide, minion, amount, events, venomous) {
  if (amount <= 0) return false;
  if (minion.warded) {
    minion.warded = false;
    events.push({ type: 'wardBreak', side: ownerSide, uid: minion.uid });
    return false;
  }
  minion.hp -= amount;
  events.push({ type: 'minionDamage', side: ownerSide, uid: minion.uid, amount });
  if (venomous && minion.hp > 0) minion.hp = 0;
  return minion.hp <= 0;
}

function sweepDead(state, events) {
  for (const side of ['player', 'rival']) {
    const s = state[side];
    const dead = s.board.filter((m) => m.hp <= 0);
    for (const m of dead) {
      events.push({ type: 'death', side, uid: m.uid, cardId: m.cardId });
      if (side === 'rival') state.stats.minionsSlain += 1;
    }
    s.board = s.board.filter((m) => m.hp > 0);
  }
}

function checkWinner(state, events) {
  if (state.winner) return;
  if (state.rival.hp <= 0 && state.player.hp > 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'rival';
  if (state.winner) events.push({ type: 'gameOver', winner: state.winner });
}

// Play a card from hand. `target` is {kind:'hero',side} or
// {kind:'minion',uid} for targeted spells; ignored otherwise.
export function playCard(state, side, handIndex, target) {
  const events = [];
  if (!canPlay(state, side, handIndex)) return events;
  const s = state[side];
  const card = CARDS[s.hand[handIndex]];
  s.hand.splice(handIndex, 1);
  s.energy -= card.cost;
  if (side === 'player') state.stats.cardsPlayed += 1;
  events.push({ type: 'play', side, cardId: card.id });

  if (card.kind === 'minion') {
    summon(state, side, card, events);
  } else {
    resolveSpell(state, side, card, target, events);
  }
  sweepDead(state, events);
  checkWinner(state, events);
  return events;
}

function resolveSpell(state, side, card, target, events) {
  const foe = other(side);
  switch (card.effect) {
    case 'damage': {
      if (!target) return;
      if (target.kind === 'hero') {
        damageHero(state, target.side, card.amount, events, card.id);
      } else {
        for (const owner of ['player', 'rival']) {
          const m = state[owner].board.find((x) => x.uid === target.uid);
          if (m) damageMinion(state, owner, m, card.amount, events, false);
        }
      }
      break;
    }
    case 'damageAllEnemyMinions':
      for (const m of state[foe].board.slice()) {
        damageMinion(state, foe, m, card.amount, events, false);
      }
      break;
    case 'heal':
      healHero(state, side, card.amount, events);
      break;
    case 'draw':
      drawCards(state, side, card.amount, events);
      break;
    case 'drainSpell':
      damageHero(state, foe, card.amount, events, card.id);
      healHero(state, side, card.amount, events);
      break;
    case 'buffAll':
      for (const m of state[side].board) { m.atk += card.amount; m.hp += card.amount; m.maxHp += card.amount; }
      events.push({ type: 'buffAll', side });
      break;
    case 'buffOne': {
      const m = state[side].board.find((x) => target && x.uid === target.uid);
      if (m) {
        m.atk += card.amount; m.hp += card.amount; m.maxHp += card.amount;
        events.push({ type: 'buffOne', side, uid: m.uid });
      }
      break;
    }
    default:
      break;
  }
}

// Attack with one of `side`'s minions. Target as in legalTargets.
export function attack(state, side, attackerUid, target) {
  const events = [];
  if (state.winner || state.active !== side) return events;
  const s = state[side];
  const foeSide = other(side);
  const attacker = s.board.find((m) => m.uid === attackerUid);
  if (!attacker || !attacker.canAttack || attacker.atk <= 0) return events;
  const legal = legalTargets(state, side);
  const ok = legal.some((t) =>
    (t.kind === 'hero' && target.kind === 'hero') ||
    (t.kind === 'minion' && target.kind === 'minion' && t.uid === target.uid));
  if (!ok) return events;

  attacker.canAttack = false;
  attacker.justPlayed = false;
  events.push({ type: 'attack', side, uid: attackerUid, target });

  let dealt = 0;
  if (target.kind === 'hero') {
    damageHero(state, foeSide, attacker.atk, events, 'attack');
    dealt = attacker.atk;
  } else {
    const defender = state[foeSide].board.find((m) => m.uid === target.uid);
    if (!defender) return events;
    const before = defender.hp;
    damageMinion(state, foeSide, defender, attacker.atk, events, attacker.kw === 'venom');
    dealt = Math.max(0, before - Math.max(0, defender.hp));
    // The defender strikes back, even if the blow was fatal.
    damageMinion(state, side, attacker, defender.atk, events, defender.kw === 'venom');
  }
  if (attacker.kw === 'drain' && dealt > 0) healHero(state, side, dealt, events);

  sweepDead(state, events);
  checkWinner(state, events);
  return events;
}

export function endTurn(state, side) {
  const events = [];
  if (state.winner || state.active !== side) return events;
  for (const m of state[side].board) m.justPlayed = false;
  events.push({ type: 'endTurn', side });
  return events;
}

// A rough board evaluation from `side`'s point of view; the AI and the
// self-test's balance probe both use it.
export function evaluate(state, side) {
  const me = state[side];
  const foe = state[other(side)];
  if (state.winner === side) return 10000;
  if (state.winner) return -10000;
  const boardValue = (b) => b.reduce((sum, m) =>
    sum + m.atk * 1.15 + m.hp + (m.kw === 'guard' ? 1.2 : 0) +
    (m.warded ? 1.5 : 0) + (m.kw === 'venom' ? 1.5 : 0), 0);
  return (me.hp - foe.hp) * 1.6
    + boardValue(me.board) - boardValue(foe.board)
    + (me.hand.length - foe.hand.length) * 0.7
    + (me.deck.length - foe.deck.length) * 0.05;
}
