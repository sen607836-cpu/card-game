// Emberfall Court — all artwork is generated here as inline SVG.
// No image assets: each card's art window is a little stained-glass
// panel — a house-tinted sky, a ring of deterministic stars, a ground
// silhouette, and a large heraldic glyph for the creature or spell.
// Rival portraits use the same glass with an arched frame.

import { HOUSES } from './cards.js';

const GLYPHS = {
  imp: '♨', runner: '⚡', hound: '♞', knight: '♞', herald: '⚑',
  dragon: '♜', flame: '♨', wildfire: '✦', acolyte: '☾', warden: '⚓',
  siren: '♪', leviathan: '≈', wave: '≈', tidepool: '☾', squire: '♟',
  stalker: '✚', oak: '♣', queen: '♛', leaf: '❧', vines: '❧',
  duelist: '⚔', keeper: '⚿', vampire: '♥', suncrown: '☀', coin: '◉',
  crown: '♛', rat: '♟', lantern: '✦', saint: '†', widow: '☠',
  judge: '⚖', gavel: '⚖', rain: '☂',
  page: '✦', countess: '◉', sister: '☾', general: '♜', ashqueen: '♚',
  you: '♞',
};

const SKIES = {
  ember: ['#3d1408', '#8a2f10', '#e25822'],
  tide: ['#081c2e', '#14486e', '#2e7fb8'],
  thorn: ['#0c2412', '#1f4d2a', '#4d9e57'],
  gild: ['#2e2205', '#6e5410', '#c9a227'],
  ash: ['#17122b', '#372a5e', '#8d7fb8'],
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Deterministic pseudo-random stream from a string seed.
function stream(seed) {
  let a = hash(seed);
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let svgCounter = 0;

export function artSVG(artKey, house, w = 200, h = 150) {
  const sky = SKIES[house] || SKIES.ash;
  const rnd = stream(artKey + house);
  // Unique per call: the same card can appear on a hidden screen and the
  // table at once, and a gradient in a display:none subtree will not paint.
  const id = `g${(svgCounter++).toString(36)}${hash(artKey + house).toString(36)}`;
  let stars = '';
  for (let i = 0; i < 26; i++) {
    const x = (rnd() * w).toFixed(1);
    const y = (rnd() * h * 0.72).toFixed(1);
    const r = (0.7 + rnd() * 1.7).toFixed(1);
    const o = (0.25 + rnd() * 0.65).toFixed(2);
    stars += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff7e0" opacity="${o}"/>`;
  }
  // Two overlapping hill silhouettes.
  const hill = (base, amp, fill, opacity) => {
    let d = `M0 ${h} L0 ${(base + rnd() * amp).toFixed(1)}`;
    for (let x = 0; x <= w; x += w / 5) {
      d += ` Q ${(x + w / 10).toFixed(1)} ${(base - rnd() * amp).toFixed(1)} ${(x + w / 5).toFixed(1)} ${(base + rnd() * amp * 0.6).toFixed(1)}`;
    }
    return `<path d="${d} L${w} ${h} Z" fill="${fill}" opacity="${opacity}"/>`;
  };
  const glyph = GLYPHS[artKey] || '✦';
  const hue = (HOUSES[house] || HOUSES.ash).hue;
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
    + `<stop offset="0" stop-color="${sky[0]}"/><stop offset="0.62" stop-color="${sky[1]}"/>`
    + `<stop offset="1" stop-color="${sky[2]}"/></linearGradient></defs>`
    + `<rect width="${w}" height="${h}" fill="url(#${id})"/>`
    + `<circle cx="${w / 2}" cy="${h * 0.46}" r="${h * 0.34}" fill="#fff3d6" opacity="0.16"/>`
    + `<circle cx="${w / 2}" cy="${h * 0.46}" r="${h * 0.34}" fill="none" stroke="#ffe9b8" stroke-opacity="0.35" stroke-width="1.5"/>`
    + stars
    + hill(h * 0.78, h * 0.1, '#000000', 0.28)
    + `<text x="${w / 2}" y="${h * 0.46}" text-anchor="middle" dominant-baseline="central" `
    + `font-size="${h * 0.52}" fill="#fff6df" stroke="${hue}" stroke-width="1.2" `
    + `style="font-family:Georgia,'Times New Roman',serif">${glyph}</text>`
    + hill(h * 0.9, h * 0.07, '#000000', 0.42)
    + `</svg>`;
}

export function portraitSVG(face, house = 'ash') {
  return artSVG(face, house, 160, 190);
}

// The card back: crossed keys over a chequered field.
export function cardBackSVG() {
  const id = `cb${(svgCounter++).toString(36)}`;
  return `<svg viewBox="0 0 200 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><pattern id="${id}" width="25" height="25" patternUnits="userSpaceOnUse">`
    + `<rect width="25" height="25" fill="#2a1a3e"/><rect width="12.5" height="12.5" fill="#3a2560"/>`
    + `<rect x="12.5" y="12.5" width="12.5" height="12.5" fill="#3a2560"/></pattern></defs>`
    + `<rect width="200" height="280" fill="url(#${id})"/>`
    + `<circle cx="100" cy="140" r="58" fill="#1c1030" stroke="#c9a227" stroke-width="3"/>`
    + `<circle cx="100" cy="140" r="48" fill="none" stroke="#c9a227" stroke-opacity="0.5" stroke-width="1.5"/>`
    + `<text x="100" y="140" text-anchor="middle" dominant-baseline="central" font-size="72" `
    + `fill="#e8c766" style="font-family:Georgia,serif">♚</text>`
    + `<text x="100" y="238" text-anchor="middle" font-size="17" letter-spacing="4" `
    + `fill="#cbb7e8" style="font-family:Georgia,serif">EMBERFALL</text></svg>`;
}
