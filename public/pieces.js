// Original piece drawings, 100 by 100.
const base = '<rect x="21" y="80" width="58" height="12" rx="5"/>';
const SHAPES = {
  p: `<path d="M41 50h18l8 31H33z"/><rect x="34" y="46" width="32" height="8" rx="4"/><circle cx="50" cy="32" r="15"/>${base}`,
  r: `<path d="M35 44h30l4 37H31z"/><path d="M27 16h12v8h6v-8h10v8h6v-8h12v24l-7 6H34l-7-6z"/>${base}`,
  n: `<path d="M31 81c0-17 13-20 14-34l-9 6c-5 4-10 3-13-1-2-3-1-7 1-10l15-19 1-13 11 8c19 4 25 25 20 63z"/><circle class="in" cx="46" cy="32" r="3.6"/><path class="ln" d="M59 27c7 8 9 21 7 38"/>${base}`,
  b: `<path d="M41 56h18l6 25H35z"/><path d="M50 14c15 12 19 28 9 41H41c-10-13-6-29 9-41z"/><path class="ln" d="M56 27 46 40"/><rect x="33" y="52" width="34" height="8" rx="4"/><circle cx="50" cy="12" r="5.5"/>${base}`,
  q: `<path d="M34 58h32l5 23H29z"/><path d="M20 27l14 17 5-24 11 22 11-22 5 24 14-17-10 34H30z"/><circle cx="20" cy="25" r="5"/><circle cx="39" cy="17" r="5"/><circle cx="61" cy="17" r="5"/><circle cx="80" cy="25" r="5"/>${base}`,
  k: `<path d="M35 60h30l5 21H30z"/><path d="M50 40c5-14 28-12 27 4-1 10-9 12-11 20H34c-2-8-10-10-11-20-1-16 22-18 27-4z"/><path d="M46 6h8v8h8v8h-8v14h-8V22h-8v-8h8z"/>${base}`,
};
export const KIND = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const installSprite = el => { el.innerHTML = `<svg width="0" height="0">${Object.entries(SHAPES).map(([k, v]) => `<symbol id="pc-${k}" viewBox="0 0 100 100">${v}</symbol>`).join('')}</svg>`; };
export const piece = (letter, cls = '') => `<svg class="pc ${letter === letter.toUpperCase() ? 'white' : 'black'} ${cls}" aria-hidden="true"><use href="#pc-${letter.toLowerCase()}"/></svg>`;
