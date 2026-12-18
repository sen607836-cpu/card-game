// Emberfall Court — rendering. Pure functions from game state to HTML
// strings; main.js owns the state, the clicks and the animation timers.
// Cards are DOM (crisp text at any size) over a canvas ember backdrop.

import { CARDS, HOUSES, KEYWORDS, cardText } from './cards.js';
import { artSVG, cardBackSVG, portraitSVG } from './art.js';

export const esc = (s) => String(s)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function cardHTML(card, { cls = '', tilt = 0, lift = 0, handIndex = -1 } = {}) {
  const house = HOUSES[card.house];
  const stats = card.kind === 'minion'
    ? `<div class="gem atk" title="Attack">${card.atk}</div><div class="gem hp" title="Health">${card.hp}</div>`
    : '';
  return `<div class="card ${cls}" data-hand="${handIndex}" `
    + `style="--house:${house.hue};--tilt:${tilt}deg;--lift:${lift}px" title="${esc(card.name)} — ${esc(cardText(card))}">`
    + `<div class="gem cost" title="Energy cost">${card.cost}</div>`
    + `<div class="sigil" title="House ${house.name}">${house.sigil}</div>`
    + `<div class="cname">${esc(card.name)}</div>`
    + `<div class="art">${artSVG(card.art, card.house)}</div>`
    + `<div class="ctext">${esc(cardText(card))}</div>`
    + (card.kind === 'spell' ? `<div class="cflavor">${esc(card.flavor)}</div>` : '')
    + stats + `</div>`;
}

export function minionHTML(minion, { cls = '' } = {}) {
  const card = CARDS[minion.cardId];
  const house = HOUSES[minion.house];
  const hurt = minion.hp < minion.maxHp ? ' hurt' : '';
  const badge = minion.kw
    ? `<div class="kw-badge">${KEYWORDS[minion.kw].label}</div>` : '';
  return `<div class="card minion ${cls}${minion.warded ? ' warded' : ''}" data-uid="${minion.uid}" `
    + `style="--house:${house.hue}" title="${esc(minion.name)} — ${esc(cardText(card))}">`
    + badge
    + `<div class="sigil">${house.sigil}</div>`
    + `<div class="cname">${esc(minion.name)}</div>`
    + `<div class="art">${artSVG(minion.art, minion.house)}</div>`
    + `<div class="ctext">${esc(cardText(card))}</div>`
    + `<div class="gem atk">${minion.atk}</div>`
    + `<div class="gem hp${hurt}">${minion.hp}</div></div>`;
}

export function heroHTML({ name, title, face, house, hp, maxHp }) {
  return `<div class="portrait">${portraitSVG(face, house)}</div>`
    + `<div><div class="hname">${esc(name)}</div><div class="htitle">${esc(title)}</div>`
    + `<div class="htitle">${hp} / ${maxHp} health</div></div>`
    + `<div class="hp-orb" title="Health">${hp}</div>`;
}

export function energyHTML(side) {
  let pips = '';
  for (let i = 0; i < side.maxEnergy; i++) {
    pips += `<span class="pip${i < side.energy ? ' full' : ''}"></span>`;
  }
  return `<span>◆ ${side.energy}/${side.maxEnergy}</span><span class="pips">${pips}</span>`;
}

export function deckHTML(side, label) {
  return `<div class="pile">${cardBackSVG()}</div><div>${label}<br>${side.deck.length} cards</div>`;
}

export function rivalHandHTML(count) {
  let backs = '';
  for (let i = 0; i < count; i++) {
    const tilt = (i - (count - 1) / 2) * 4;
    backs += `<div class="back" style="--tilt:${tilt}deg">${cardBackSVG()}</div>`;
  }
  return backs || '<div style="color:#7d6ba3;font-style:italic">empty hand</div>';
}

// Floating combat numbers over an element, positioned in stage coords.
export function floatNumber(stage, el, text, color) {
  if (!el) return;
  const s = stage.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const scale = s.width / 1280 || 1;
  const div = document.createElement('div');
  div.className = 'float-num';
  div.textContent = text;
  div.style.color = color;
  div.style.left = `${(r.left - s.left + r.width / 2) / scale - 18}px`;
  div.style.top = `${(r.top - s.top) / scale + 6}px`;
  stage.appendChild(div);
  setTimeout(() => div.remove(), 1100);
}

// Slow drifting embers behind everything.
export function startEmbers(canvas) {
  const ctx = canvas.getContext('2d');
  const motes = Array.from({ length: 70 }, () => ({
    x: Math.random() * 1280, y: Math.random() * 860,
    r: 0.8 + Math.random() * 2.2, vy: -(0.12 + Math.random() * 0.4),
    vx: (Math.random() - 0.5) * 0.25, phase: Math.random() * Math.PI * 2,
  }));
  let t = 0;
  (function frame() {
    t += 0.016;
    ctx.clearRect(0, 0, 1280, 860);
    for (const m of motes) {
      m.y += m.vy; m.x += m.vx + Math.sin(t * 1.4 + m.phase) * 0.18;
      if (m.y < -6) { m.y = 866; m.x = Math.random() * 1280; }
      if (m.x < -6) m.x = 1286; if (m.x > 1286) m.x = -6;
      const glow = 0.35 + 0.3 * Math.sin(t * 2.2 + m.phase);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 176, 92, ${glow.toFixed(3)})`;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  })();
}

export function fitStage(stage) {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 860);
  stage.style.transform = `scale(${scale})`;
  stage.style.marginTop = `${Math.max(0, (window.innerHeight - 860 * scale) / 2)}px`;
}
