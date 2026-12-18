// Emberfall Court — the rival's brain.
//
// The AI plans one action at a time: it enumerates every legal play and
// attack, scores each by simulating it on a cloned state and evaluating
// the result, then picks the best — unless its `skill` roll says this is
// a sloppy moment, in which case it picks something merely reasonable.
// Planning is separate from acting so the UI can animate each step and
// the self-test can run whole AI-vs-AI duels headlessly.

import { CARDS } from './cards.js';
import {
  attack, beginTurn, canPlay, endTurn, evaluate, legalTargets,
  needsTarget, other, playCard,
} from './engine.js';

function clone(state) {
  return {
    rng: state.rng,
    turn: state.turn,
    active: state.active,
    winner: state.winner,
    player: structuredClone(state.player),
    rival: structuredClone(state.rival),
    log: [],
    stats: { ...state.stats },
  };
}

function allTargets(state, side, card) {
  if (card.effect === 'buffOne') {
    return state[side].board.map((m) => ({ kind: 'minion', uid: m.uid }));
  }
  // Damage spells may hit anything on the table.
  const targets = [{ kind: 'hero', side: other(side) }, { kind: 'hero', side }];
  for (const owner of ['player', 'rival']) {
    for (const m of state[owner].board) targets.push({ kind: 'minion', uid: m.uid });
  }
  return targets;
}

// Every action `side` could take right now, each with a simulated score.
export function candidateActions(state, side) {
  const out = [];
  const s = state[side];
  s.hand.forEach((cardId, index) => {
    if (!canPlay(state, side, index)) return;
    const card = CARDS[cardId];
    const targets = needsTarget(card) ? allTargets(state, side, card) : [null];
    for (const target of targets) {
      const sim = clone(state);
      playCard(sim, side, index, target);
      out.push({
        kind: 'play', handIndex: index, target,
        score: evaluate(sim, side) + card.cost * 0.12,
      });
    }
  });
  for (const m of s.board) {
    if (!m.canAttack || m.atk <= 0) continue;
    for (const target of legalTargets(state, side)) {
      const sim = clone(state);
      attack(sim, side, m.uid, target);
      out.push({
        kind: 'attack', uid: m.uid, target,
        score: evaluate(sim, side),
      });
    }
  }
  return out;
}

// Choose the next action, or null when the turn is spent. `skill` in
// [0,1]: 1 always takes the best line found.
export function chooseAction(state, side, skill) {
  const base = evaluate(state, side);
  const candidates = candidateActions(state, side)
    .filter((a) => a.score > base - 0.4)
    .sort((a, b) => b.score - a.score);
  if (!candidates.length) return null;
  if (state.rng() < skill) return candidates[0];
  const sloppy = candidates.slice(0, Math.min(4, candidates.length));
  return sloppy[Math.floor(state.rng() * sloppy.length)];
}

export function applyAction(state, side, action) {
  if (!action) return [];
  if (action.kind === 'play') return playCard(state, side, action.handIndex, action.target);
  return attack(state, side, action.uid, action.target);
}

// Play a whole turn at once (self-test / balance probe). Returns events.
export function takeTurn(state, side, skill) {
  const events = [...beginTurn(state, side)];
  let guard = 0;
  while (!state.winner && guard++ < 40) {
    const action = chooseAction(state, side, skill);
    if (!action) break;
    events.push(...applyAction(state, side, action));
  }
  events.push(...endTurn(state, side));
  return events;
}
