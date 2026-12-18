// Emberfall Court — screens, input, and the duel controller.
// The engine (engine.js) owns the rules; this file owns everything the
// player sees and clicks, the rival's animated turn, the saved court
// record, and the ?shot= / ?selftest=1 harnesses used for screenshots
// and verification.

import { CARDS, DIFFICULTIES, PLAYER_DECK, RIVALS } from './cards.js';
import {
  attack, beginTurn, canPlay, endTurn, legalTargets, needsTarget,
  newDuel, playCard,
} from './engine.js';
import { applyAction, chooseAction, takeTurn } from './ai.js';
import { isMuted, setMuted, sfx } from './audio.js';
import {
  cardHTML, deckHTML, energyHTML, esc, fitStage, floatNumber, heroHTML,
  minionHTML, rivalHandHTML, startEmbers,
} from './ui.js';
import { portraitSVG } from './art.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const SAVE_KEY = 'emberfall-court-v1';

const save = loadSave();
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { unlocked: 1, stars: {}, wins: 0, losses: 0, difficulty: 'courtly', muted: false, ...JSON.parse(raw) };
  } catch { /* private mode etc. — play unsaved */ }
  return { unlocked: 1, stars: {}, wins: 0, losses: 0, difficulty: 'courtly', muted: false };
}
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* unsaved */ }
}
setMuted(save.muted);

let duel = null;          // engine state
let rival = null;         // RIVALS entry being fought
let rivalIndex = 0;
let skill = 0.8;
let busy = false;         // rival turn / animation in flight
let selectedAttacker = null;
let pendingSpell = null;  // hand index awaiting a target
let lastLog = '';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function show(screenId) {
  for (const s of document.querySelectorAll('.screen')) {
    s.classList.toggle('on', s.id === screenId);
  }
}

function recordLine() {
  const stars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  return `Court record: ${save.wins} won · ${save.losses} lost · ${stars} ★ earned`;
}

/* ---------------- title & court ---------------- */

function renderTitle() {
  const showcase = ['cinder-dragon', 'glass-siren', 'briar-queen'];
  $('title-cards').innerHTML = showcase.map((id, i) =>
    `<div style="--d:${i * 0.45}s;--tilt:${(i - 1) * 7}deg">${cardHTML(CARDS[id])}</div>`,
  ).join('');
  $('diff-buttons').innerHTML = Object.entries(DIFFICULTIES).map(([key, d]) =>
    `<button data-diff="${key}" class="${save.difficulty === key ? 'sel' : ''}">${d.label}</button>`).join(' ');
  for (const b of $('diff-buttons').querySelectorAll('button')) {
    b.onclick = () => { save.difficulty = b.dataset.diff; persist(); sfx.click(); renderTitle(); };
  }
  $('btn-mute').textContent = `Sound: ${isMuted() ? 'Off' : 'On'}`;
  $('title-record').textContent = save.wins + save.losses > 0 ? recordLine() : 'A complete card duel — no downloads, no network, just nerve.';
}

function renderCourt() {
  $('rivals').innerHTML = RIVALS.map((r, i) => {
    const open = i < save.unlocked;
    const stars = save.stars[r.id] || 0;
    return `<div class="rival-card ${open ? 'open' : 'locked'}" data-rival="${i}" `
      + `title="${open ? `Duel ${esc(r.name)}` : 'Defeat the previous rival to unlock'}">`
      + (open ? '' : '<div class="lock">🔒</div>')
      + `<div class="portrait">${portraitSVG(r.face, 'ash')}</div>`
      + `<h3>${esc(r.name)}</h3><div class="rtitle">${esc(r.title)}</div>`
      + `<div class="rhp">♥ ${r.hp + DIFFICULTIES[save.difficulty].hpDelta} health · ${r.deck.length}-card deck</div>`
      + `<div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>`
      + (open ? '<button class="btn small">Duel</button>' : '<div class="rtitle">seat locked</div>')
      + `</div>`;
  }).join('');
  for (const el of $('rivals').querySelectorAll('.rival-card.open')) {
    el.onclick = () => { sfx.click(); startDuel(Number(el.dataset.rival)); };
  }
  $('court-record').textContent = recordLine();
}

/* ---------------- duel setup ---------------- */

function startDuel(index, seed = (Date.now() % 2147483647) || 7) {
  rivalIndex = index;
  rival = RIVALS[index];
  const diff = DIFFICULTIES[save.difficulty];
  skill = Math.max(0.05, Math.min(1, rival.skill + diff.skillDelta));
  duel = newDuel({
    playerDeck: PLAYER_DECK,
    rivalDeck: rival.deck,
    rivalHp: rival.hp + diff.hpDelta,
    seed,
  });
  selectedAttacker = null;
  pendingSpell = null;
  busy = false;
  $('overlay-end').classList.remove('on');
  show('screen-duel');
  lastLog = `${rival.name}: “${rival.taunt}”`;
  const events = beginTurn(duel, 'player');
  render();
  playEvents(events);
}

function score() {
  return duel.stats.damageDealt * 10 + duel.stats.minionsSlain * 25
    + Math.max(0, 40 - duel.turn) * 5 + Math.max(0, duel.player.hp) * 4;
}

/* ---------------- rendering the table ---------------- */

function targetableUids() {
  if (!duel || duel.active !== 'player' || busy) return new Set();
  if (selectedAttacker != null) {
    return new Set(legalTargets(duel, 'player')
      .filter((t) => t.kind === 'minion').map((t) => t.uid));
  }
  if (pendingSpell != null) {
    const card = CARDS[duel.player.hand[pendingSpell]];
    if (card.effect === 'buffOne') return new Set(duel.player.board.map((m) => m.uid));
    return new Set([...duel.player.board, ...duel.rival.board].map((m) => m.uid));
  }
  return new Set();
}

function heroTargetable(side) {
  if (!duel || duel.active !== 'player' || busy) return false;
  if (selectedAttacker != null && side === 'rival') {
    return legalTargets(duel, 'player').some((t) => t.kind === 'hero');
  }
  if (pendingSpell != null) {
    const card = CARDS[duel.player.hand[pendingSpell]];
    return card.effect === 'damage';
  }
  return false;
}

function render() {
  if (!duel) return;
  const targets = targetableUids();
  const buffing = pendingSpell != null
    && CARDS[duel.player.hand[pendingSpell]]?.effect === 'buffOne';

  const rh = $('rival-hero');
  rh.innerHTML = heroHTML({
    name: rival.name, title: rival.title, face: rival.face, house: 'ash',
    hp: duel.rival.hp, maxHp: duel.rival.maxHp,
  });
  rh.className = 'hero' + (heroTargetable('rival') ? ' targetable' : '');
  const ph = $('player-hero');
  ph.innerHTML = heroHTML({
    name: 'You', title: 'Challenger of the Court', face: 'you', house: 'ember',
    hp: duel.player.hp, maxHp: duel.player.maxHp,
  });
  ph.className = 'hero' + (heroTargetable('player') ? ' friendly-target' : '');

  $('rival-hand').innerHTML = rivalHandHTML(duel.rival.hand.length);
  $('rival-energy').innerHTML = energyHTML(duel.rival);
  $('player-energy').innerHTML = energyHTML(duel.player);
  $('rival-deck').innerHTML = deckHTML(duel.rival, 'Rival deck');
  $('player-deck').innerHTML = deckHTML(duel.player, 'Your deck');

  const boardHTML = (side) => {
    const board = duel[side].board;
    if (!board.length) {
      return `<div class="empty-note">${side === 'rival' ? 'The rival’s seats are empty — strike now.' : 'Your seats are empty. Play a minion from your hand.'}</div>`;
    }
    return board.map((m) => {
      let cls = '';
      if (targets.has(m.uid)) cls = buffing ? 'friendly-target' : 'targetable';
      else if (side === 'player' && duel.active === 'player' && !busy) {
        if (m.uid === selectedAttacker) cls = 'selected';
        else if (m.canAttack && m.atk > 0) cls = 'ready';
        else cls = 'spent';
      } else if (side === 'player' && !m.canAttack) cls = 'spent';
      return minionHTML(m, { cls });
    }).join('');
  };
  $('rival-board').innerHTML = boardHTML('rival');
  $('player-board').innerHTML = boardHTML('player');

  const n = duel.player.hand.length;
  $('player-hand').innerHTML = duel.player.hand.map((id, i) => {
    const card = CARDS[id];
    const playable = duel.active === 'player' && !busy && canPlay(duel, 'player', i);
    const tilt = (i - (n - 1) / 2) * 3.2;
    const lift = Math.abs(i - (n - 1) / 2) * 5;
    return cardHTML(card, {
      handIndex: i, tilt, lift,
      cls: `${playable ? 'playable' : 'unplayable'}${pendingSpell === i ? ' selected' : ''}`,
    });
  }).join('') || '<div class="empty-note" style="color:#7d6ba3;font-style:italic;padding-bottom:80px">Your hand is empty.</div>';

  $('banner').textContent = duel.winner
    ? (duel.winner === 'player' ? 'The seat is yours' : 'The court prevails')
    : duel.active === 'player' ? `Your turn · round ${duel.turn}` : `${rival.name} is plotting…`;
  $('log-line').textContent = lastLog;
  $('score-line').innerHTML =
    `Score <b>${score()}</b> · slain <b>${duel.stats.minionsSlain}</b> · round <b>${duel.turn}</b>`;
  $('btn-end-turn').disabled = busy || duel.active !== 'player' || !!duel.winner;
}

/* ---------------- event feedback ---------------- */

function elFor(side, uid) {
  if (uid != null) return document.querySelector(`.minion[data-uid="${uid}"]`);
  return $(side === 'player' ? 'player-hero' : 'rival-hero');
}

function playEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'draw': if (e.side === 'player') sfx.draw(); break;
      case 'play': {
        const card = CARDS[e.cardId];
        lastLog = `${e.side === 'player' ? 'You play' : `${rival.name} plays`} ${card.name}.`;
        if (card.kind === 'spell') sfx.spell(); else sfx.play();
        break;
      }
      case 'heroDamage':
        floatNumber(stage, elFor(e.side), `-${e.amount}`, '#ff7a6b');
        elFor(e.side)?.classList.add('shaking');
        sfx.hurt();
        break;
      case 'heroHeal':
        if (e.amount > 0) { floatNumber(stage, elFor(e.side), `+${e.amount}`, '#7fe08f'); sfx.heal(); }
        break;
      case 'minionDamage':
        floatNumber(stage, elFor(e.side, e.uid), `-${e.amount}`, '#ffb199');
        break;
      case 'wardBreak':
        floatNumber(stage, elFor(e.side, e.uid), 'Ward!', '#a8d8f5');
        sfx.ward();
        break;
      case 'death': {
        const card = CARDS[e.cardId];
        lastLog = `${card.name} is destroyed.`;
        sfx.death();
        break;
      }
      case 'fatigue':
        lastLog = `${e.side === 'player' ? 'You are' : `${rival.name} is`} out of cards — fatigue bites for ${e.amount}.`;
        break;
      case 'burn':
        lastLog = `A card burns away: ${CARDS[e.cardId].name}.`;
        break;
      default: break;
    }
  }
  $('log-line').textContent = lastLog;
}

/* ---------------- player actions ---------------- */

async function doPlay(handIndex, target) {
  const events = playCard(duel, 'player', handIndex, target);
  pendingSpell = null;
  selectedAttacker = null;
  render();
  playEvents(events);
  await afterAction();
}

async function doAttack(uid, target) {
  const el = elFor('player', uid);
  if (el) { el.style.setProperty('--lunge', '-36px'); el.classList.add('lunging'); }
  sfx.attack();
  await wait(300);
  const events = attack(duel, 'player', uid, target);
  selectedAttacker = null;
  render();
  playEvents(events);
  await afterAction();
}

async function afterAction() {
  if (duel.winner) await finishDuel();
}

async function endPlayerTurn() {
  if (busy || duel.active !== 'player' || duel.winner) return;
  busy = true;
  selectedAttacker = null;
  pendingSpell = null;
  endTurn(duel, 'player');
  lastLog = `${rival.name} takes the floor…`;
  render();
  await wait(650);

  playEvents(beginTurn(duel, 'rival'));
  render();
  let guard = 0;
  while (!duel.winner && guard++ < 40) {
    const action = chooseAction(duel, 'rival', skill);
    if (!action) break;
    if (action.kind === 'attack') {
      const el = elFor('rival', action.uid);
      if (el) { el.style.setProperty('--lunge', '36px'); el.classList.add('lunging'); }
      sfx.attack();
      await wait(420);
    } else {
      await wait(520);
    }
    const events = applyAction(duel, 'rival', action);
    render();
    playEvents(events);
    await wait(420);
  }
  endTurn(duel, 'rival');
  if (duel.winner) { busy = false; await finishDuel(); return; }

  playEvents(beginTurn(duel, 'player'));
  busy = false;
  lastLog = 'Your move, challenger.';
  sfx.turn();
  render();
}

async function finishDuel() {
  busy = true;
  render();
  await wait(900);
  const won = duel.winner === 'player';
  const stars = won
    ? 1 + (duel.player.hp >= 15 ? 1 : 0) + (duel.turn <= 9 ? 1 : 0)
    : 0;
  if (!finishDuel.recorded) {
    finishDuel.recorded = true;
    if (won) {
      save.wins += 1;
      save.stars[rival.id] = Math.max(save.stars[rival.id] || 0, stars);
      save.unlocked = Math.max(save.unlocked, Math.min(RIVALS.length, rivalIndex + 2));
    } else {
      save.losses += 1;
    }
    persist();
  }
  $('end-title').textContent = won ? 'Victory' : 'Defeat';
  $('end-title').className = won ? 'win' : 'lose';
  $('end-verdict').textContent = won
    ? (rivalIndex === RIVALS.length - 1
      ? 'The Ashen Queen kneels. Emberfall Court is yours.'
      : `${rival.name} yields the seat. The next rival is watching.`)
    : `${rival.name} keeps the seat — this time. Shuffle up and return.`;
  $('end-stars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
  $('end-stats').innerHTML = [
    ['Final score', score()],
    ['Rounds played', duel.turn],
    ['Damage dealt', duel.stats.damageDealt],
    ['Minions slain', duel.stats.minionsSlain],
    ['Cards played', duel.stats.cardsPlayed],
    ['Health remaining', Math.max(0, duel.player.hp)],
  ].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
  $('overlay-end').classList.add('on');
  if (won) sfx.win(); else sfx.lose();
  busy = false;
}

/* ---------------- input wiring ---------------- */

function onTableClick(ev) {
  if (!duel || busy || duel.active !== 'player' || duel.winner) return;
  const handEl = ev.target.closest('.hand .card');
  const minionEl = ev.target.closest('.minion');
  const heroEl = ev.target.closest('.hero');

  if (handEl) {
    const index = Number(handEl.dataset.hand);
    const card = CARDS[duel.player.hand[index]];
    if (!canPlay(duel, 'player', index)) {
      sfx.error();
      lastLog = card.cost > duel.player.energy
        ? `Not enough energy for ${card.name} (needs ◆${card.cost}).`
        : card.kind === 'minion' ? 'Your seats are full — five minions at most.' : 'You need a minion first.';
      render();
      return;
    }
    selectedAttacker = null;
    if (needsTarget(card)) {
      pendingSpell = pendingSpell === index ? null : index;
      lastLog = pendingSpell == null ? 'Spell put away.' : `Choose a target for ${card.name}.`;
      sfx.click();
      render();
    } else {
      doPlay(index, null);
    }
    return;
  }

  if (pendingSpell != null) {
    const card = CARDS[duel.player.hand[pendingSpell]];
    if (minionEl && targetableUids().has(Number(minionEl.dataset.uid))) {
      doPlay(pendingSpell, { kind: 'minion', uid: Number(minionEl.dataset.uid) });
      return;
    }
    if (heroEl && card.effect === 'damage') {
      doPlay(pendingSpell, { kind: 'hero', side: heroEl.id === 'player-hero' ? 'player' : 'rival' });
      return;
    }
    pendingSpell = null;
    render();
    return;
  }

  if (minionEl) {
    const uid = Number(minionEl.dataset.uid);
    if (selectedAttacker != null && targetableUids().has(uid)) {
      doAttack(selectedAttacker, { kind: 'minion', uid });
      return;
    }
    const mine = duel.player.board.find((m) => m.uid === uid);
    if (mine && mine.canAttack && mine.atk > 0) {
      selectedAttacker = selectedAttacker === uid ? null : uid;
      lastLog = selectedAttacker == null ? 'Attack called off.'
        : `${mine.name} awaits your order — choose a target.`;
      sfx.click();
      render();
    } else if (mine) {
      lastLog = mine.justPlayed && mine.kw !== 'swift'
        ? `${mine.name} just arrived and cannot attack yet.`
        : `${mine.name} has already attacked this turn.`;
      sfx.error();
      render();
    }
    return;
  }

  if (heroEl && heroEl.id === 'rival-hero' && selectedAttacker != null) {
    if (heroTargetable('rival')) { doAttack(selectedAttacker, { kind: 'hero', side: 'rival' }); return; }
    lastLog = 'A Guard minion bars the way — deal with it first.';
    sfx.error();
    render();
    return;
  }

  selectedAttacker = null;
  render();
}

function wire() {
  $('screen-duel').addEventListener('click', onTableClick);
  $('btn-enter').onclick = () => { sfx.click(); renderCourt(); show('screen-court'); };
  $('btn-rules').onclick = () => { sfx.click(); $('overlay-rules').classList.add('on'); };
  $('btn-close-rules').onclick = () => { sfx.click(); $('overlay-rules').classList.remove('on'); };
  $('btn-mute').onclick = () => {
    save.muted = !save.muted; setMuted(save.muted); persist(); renderTitle(); sfx.click();
  };
  $('btn-back-title').onclick = () => { sfx.click(); renderTitle(); show('screen-title'); };
  $('btn-end-turn').onclick = () => endPlayerTurn();
  $('btn-concede').onclick = async () => {
    if (!duel || duel.winner || busy) return;
    duel.winner = 'rival';
    lastLog = 'You concede the seat.';
    await finishDuel();
  };
  $('btn-rematch').onclick = () => { finishDuel.recorded = false; sfx.click(); startDuel(rivalIndex); };
  $('btn-to-court').onclick = () => {
    finishDuel.recorded = false;
    $('overlay-end').classList.remove('on');
    renderCourt();
    show('screen-court');
  };
  document.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space' && $('screen-duel').classList.contains('on')) {
      ev.preventDefault(); endPlayerTurn();
    } else if (ev.key === 'Escape') {
      selectedAttacker = null; pendingSpell = null;
      $('overlay-rules').classList.remove('on');
      if (duel) render();
    } else if (ev.key === 'm' || ev.key === 'M') {
      save.muted = !save.muted; setMuted(save.muted); persist(); renderTitle();
    }
  });
  window.addEventListener('resize', () => fitStage(stage));
}

/* ---------------- staged scenes for screenshots ---------------- */

let shotUid = 9000;
function stagedMinion(cardId, { hp = null, canAttack = true, warded = null } = {}) {
  const c = CARDS[cardId];
  return {
    uid: shotUid++, cardId, name: c.name, house: c.house, art: c.art,
    atk: c.atk, hp: hp ?? c.hp, maxHp: c.hp, kw: c.kw,
    warded: warded ?? c.kw === 'ward', canAttack, justPlayed: false,
  };
}

function stagedDuel(endState) {
  rivalIndex = 2;
  rival = RIVALS[2];
  skill = rival.skill;
  duel = newDuel({ playerDeck: PLAYER_DECK, rivalDeck: rival.deck, rivalHp: rival.hp, seed: 42 });
  duel.turn = 7;
  duel.active = 'player';
  duel.player.hp = endState === 'loss' ? 0 : 21;
  duel.rival.hp = endState === 'win' ? 0 : 14;
  duel.player.maxEnergy = 7; duel.player.energy = 5;
  duel.rival.maxEnergy = 7; duel.rival.energy = 0;
  duel.player.hand = ['ember-knight', 'wildfire', 'glass-siren', 'kindle', 'briar-queen'];
  duel.rival.hand = ['cold-verdict', 'hollow-saint', 'ashen-rain', 'widow-of-ash'];
  duel.player.board = [
    stagedMinion('forge-hound'),
    stagedMinion('tide-warden', { hp: 3 }),
    stagedMinion('spark-runner'),
    stagedMinion('gilded-vampire', { canAttack: false }),
  ];
  duel.rival.board = [
    stagedMinion('hollow-saint', { hp: 2 }),
    stagedMinion('vault-keeper'),
    stagedMinion('thorn-stalker'),
  ];
  duel.stats = { damageDealt: 16, cardsPlayed: 9, minionsSlain: 4 };
  selectedAttacker = duel.player.board[0].uid;
  lastLog = 'Forge Hound awaits your order — choose a target.';
  show('screen-duel');
  render();
  if (endState) {
    duel.winner = endState === 'win' ? 'player' : 'rival';
    finishDuel.recorded = true; // staged: do not touch the saved record
    render();
    const won = endState === 'win';
    $('end-title').textContent = won ? 'Victory' : 'Defeat';
    $('end-title').className = won ? 'win' : 'lose';
    $('end-verdict').textContent = won
      ? 'Sister Bell yields the seat. The next rival is watching.'
      : 'Sister Bell keeps the seat — this time. Shuffle up and return.';
    $('end-stars').textContent = won ? '★★☆' : '';
    $('end-stats').innerHTML = [
      ['Final score', score()], ['Rounds played', duel.turn],
      ['Damage dealt', duel.stats.damageDealt], ['Minions slain', duel.stats.minionsSlain],
      ['Cards played', duel.stats.cardsPlayed], ['Health remaining', Math.max(0, duel.player.hp)],
    ].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
    $('overlay-end').classList.add('on');
  }
}

/* ---------------- self-test ---------------- */

function selfTest() {
  const lines = [];
  let pass = 0; let fail = 0;
  const check = (name, cond) => {
    if (cond) { pass++; lines.push(`PASS ${name}`); }
    else { fail++; lines.push(`FAIL ${name}`); }
  };
  const fresh = (seed = 3) => {
    const s = newDuel({ playerDeck: PLAYER_DECK, rivalDeck: RIVALS[0].deck, rivalHp: 24, seed });
    beginTurn(s, 'player');
    return s;
  };

  check('player deck is 30 known cards',
    PLAYER_DECK.length === 30 && PLAYER_DECK.every((id) => CARDS[id]));
  check('every rival deck is known cards',
    RIVALS.every((r) => r.deck.length >= 20 && r.deck.every((id) => CARDS[id])));
  check('opening hands 4 vs 4 after first draw', (() => {
    const s = fresh(); return s.player.hand.length === 4 && s.rival.hand.length === 4;
  })());
  check('energy grows and refills', (() => {
    const s = fresh(); const e1 = s.player.energy;
    endTurn(s, 'player'); beginTurn(s, 'rival'); endTurn(s, 'rival'); beginTurn(s, 'player');
    return e1 === 1 && s.player.maxEnergy === 2 && s.player.energy === 2;
  })());
  check('cannot play what you cannot afford', (() => {
    const s = fresh(); s.player.hand = ['cinder-dragon'];
    return !canPlay(s, 'player', 0) && playCard(s, 'player', 0, null).length === 0;
  })());
  check('swift attacks at once, others wait', (() => {
    const s = fresh(); s.player.energy = 9; s.player.hand = ['spark-runner', 'forge-hound'];
    playCard(s, 'player', 0, null); playCard(s, 'player', 0, null);
    const [runner, hound] = s.player.board;
    return runner.canAttack && !hound.canAttack
      && attack(s, 'player', runner.uid, { kind: 'hero', side: 'rival' }).length > 0
      && s.rival.hp === 24 - 3;
  })());
  check('guard must be attacked first', (() => {
    const s = fresh(); s.player.energy = 9; s.rival.energy = 9;
    s.player.hand = ['ember-knight']; playCard(s, 'player', 0, null);
    s.active = 'rival'; s.rival.hand = ['tide-warden']; playCard(s, 'rival', 0, null);
    s.active = 'player'; s.player.board[0].canAttack = true;
    const targets = legalTargets(s, 'player');
    return targets.length === 1 && targets[0].kind === 'minion'
      && attack(s, 'player', s.player.board[0].uid, { kind: 'hero', side: 'rival' }).length === 0;
  })());
  check('ward prevents first damage only', (() => {
    const s = fresh(); s.player.energy = 9; s.player.hand = ['glass-siren', 'kindle', 'kindle'];
    playCard(s, 'player', 0, null);
    const siren = s.player.board[0];
    playCard(s, 'player', 0, { kind: 'minion', uid: siren.uid });
    const afterWard = siren.hp === 4 && !siren.warded;
    playCard(s, 'player', 0, { kind: 'minion', uid: siren.uid });
    return afterWard && siren.hp === 2;
  })());
  check('venom destroys through health', (() => {
    const s = fresh(); s.player.energy = 9; s.rival.energy = 9;
    s.player.hand = ['thorn-stalker']; playCard(s, 'player', 0, null);
    s.active = 'rival'; s.rival.hand = ['oakheart']; playCard(s, 'rival', 0, null);
    s.active = 'player'; s.player.board[0].canAttack = true;
    attack(s, 'player', s.player.board[0].uid, { kind: 'minion', uid: s.rival.board[0].uid });
    return s.rival.board.length === 0;
  })());
  check('drain heals the hero', (() => {
    const s = fresh(); s.player.energy = 9; s.player.hp = 20;
    s.player.hand = ['gilded-vampire']; playCard(s, 'player', 0, null);
    s.player.board[0].canAttack = true;
    attack(s, 'player', s.player.board[0].uid, { kind: 'hero', side: 'rival' });
    return s.player.hp === 24 && s.rival.hp === 20;
  })());
  check('rally and insight battlecries fire', (() => {
    const s = fresh(); s.player.energy = 10;
    s.player.hand = ['cinder-imp', 'pyre-herald', 'mist-acolyte'];
    playCard(s, 'player', 0, null);
    playCard(s, 'player', 0, null);
    const impAtk = s.player.board[0].atk;
    const handBefore = s.player.hand.length;
    playCard(s, 'player', 0, null);
    return impAtk === 3 && s.player.hand.length === handBefore;
  })());
  check('board caps at five', (() => {
    const s = fresh(); s.player.energy = 10;
    s.player.hand = Array(6).fill('cinder-imp');
    for (let i = 0; i < 6; i++) playCard(s, 'player', 0, null);
    return s.player.board.length === 5;
  })());
  check('fatigue escalates on empty deck', (() => {
    const s = fresh(); s.player.deck = []; s.player.hp = 30;
    endTurn(s, 'player'); beginTurn(s, 'rival'); endTurn(s, 'rival'); beginTurn(s, 'player');
    endTurn(s, 'player'); beginTurn(s, 'rival'); endTurn(s, 'rival'); beginTurn(s, 'player');
    return s.player.hp === 30 - 1 - 2;
  })());
  check('lethal ends the duel', (() => {
    const s = fresh(); s.rival.hp = 2; s.player.energy = 5; s.player.hand = ['kindle'];
    playCard(s, 'player', 0, { kind: 'hero', side: 'rival' });
    return s.winner === 'player';
  })());
  check('AI duels always finish with a winner', (() => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = newDuel({
        playerDeck: PLAYER_DECK, rivalDeck: RIVALS[seed % RIVALS.length].deck,
        rivalHp: RIVALS[seed % RIVALS.length].hp, seed: seed * 97,
      });
      let rounds = 0;
      while (!s.winner && rounds++ < 80) {
        takeTurn(s, 'player', 0.9);
        if (!s.winner) takeTurn(s, 'rival', RIVALS[seed % RIVALS.length].skill);
      }
      if (!s.winner) return false;
    }
    return true;
  })());
  check('balance probe: sharp play beats the first rival', (() => {
    let wins = 0; const games = 30;
    for (let seed = 1; seed <= games; seed++) {
      const s = newDuel({ playerDeck: PLAYER_DECK, rivalDeck: RIVALS[0].deck, rivalHp: RIVALS[0].hp, seed: seed * 131 });
      let rounds = 0;
      while (!s.winner && rounds++ < 80) {
        takeTurn(s, 'player', 1);
        if (!s.winner) takeTurn(s, 'rival', RIVALS[0].skill);
      }
      if (s.winner === 'player') wins++;
    }
    lines.push(`INFO sharp-vs-Pip win rate ${wins}/${games}`);
    return wins >= games * 0.55;
  })());
  check('the Ashen Queen is a real final boss', (() => {
    let wins = 0; const games = 30;
    for (let seed = 1; seed <= games; seed++) {
      const s = newDuel({ playerDeck: PLAYER_DECK, rivalDeck: RIVALS[4].deck, rivalHp: RIVALS[4].hp, seed: seed * 57 });
      let rounds = 0;
      while (!s.winner && rounds++ < 80) {
        takeTurn(s, 'player', 1);
        if (!s.winner) takeTurn(s, 'rival', 1);
      }
      if (s.winner === 'player') wins++;
    }
    lines.push(`INFO sharp-vs-Queen win rate ${wins}/${games}`);
    return wins <= games * 0.85;
  })());

  const out = $('test-output');
  out.style.display = 'block';
  out.textContent = `Emberfall Court self-test\n${lines.join('\n')}\n${pass}/${pass + fail} PASS`;
  document.title = `selftest ${pass}/${pass + fail}`;
}

/* ---------------- boot ---------------- */

wire();
fitStage(stage);
startEmbers($('embers'));
renderTitle();

const params = new URLSearchParams(location.search);
if (params.has('selftest')) {
  selfTest();
} else if (params.get('shot') === 'table') {
  stagedDuel(null);
} else if (params.get('shot') === 'win') {
  stagedDuel('win');
} else if (params.get('shot') === 'loss') {
  stagedDuel('loss');
} else if (params.get('shot') === 'court') {
  save.unlocked = Math.max(save.unlocked, 3);
  renderCourt();
  show('screen-court');
}
