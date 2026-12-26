// 그림: img/ 폴더의 제미나이 그림(원본과 자르는 도구는 그림원본/)을 불러다 씀
const svg = (box, body, cls = '') => `<svg class="${cls}" viewBox="${box}" ${cls === 'pet' || cls === 'low' ? 'preserveAspectRatio="xMidYMax meet"' : ''} aria-hidden="true">${body}</svg>`;
const pic = (n, x, y, w, h, more = '') => `<image href="img/${n}.webp" x="${x}" y="${y}" width="${w}" height="${h}" ${more}/>`;
const FACES = ['normal', 'happy', 'sad'];

// ---------- 토핑 (가운데가 0,0) ----------
const food = (k, w) => pic(k, -w / 2, -w * .42, w, w * .84);
const tops = (list, cx, cy, rx, ry, w) => {
  const at = list.length > 2 ? [[-.5, -.12], [.5, -.12], [0, .42], [0, -.5]] : list.length > 1 ? [[-.4, 0], [.42, .05]] : [[0, 0]];
  return list.map((t, i) => `<g transform="translate(${cx + at[i][0] * rx} ${cy + at[i][1] * ry})">${food(t, w)}</g>`).join('');
};
const STEAM = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="steam" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".9"><path d="M-46 0q-13-15 0-28t0-26"/><path d="M0-6q-13-15 0-28t0-26"/><path d="M46 0q-13-15 0-28t0-26"/></g></g>`;

// ---------- 냄비와 가스레인지 ----------
// s: {water, fire, hot, noodle, soup, tops[], burnt, bowl}
function potArt(s) {
  const kind = s.burnt ? 'burnt' : s.bowl ? 'empty' : s.noodle ? (s.soup ? 'ramen' : 'wnoodle') : s.soup ? 'soup' : s.water ? 'water' : 'empty';
  const boil = s.hot && s.fire && !s.burnt;
  const bub = boil ? [[-62, 4, 0], [-26, 18, .3], [14, -18, .5], [52, 12, .15], [68, -6, .6], [-6, 0, .8]].map(([x, y, d]) => `<circle class="bub" style="animation-delay:-${d}s" cx="${150 + x}" cy="${84 + y}" r="7" fill="#fff" opacity=".8"/>`).join('') : '';
  const smoke = s.burnt ? '<g class="smoke" fill="#6b5e5a"><circle cx="112" cy="36" r="20"/><circle cx="150" cy="16" r="26"/><circle cx="190" cy="38" r="18"/></g>' : '';
  const flame = s.fire ? `<g class="flame">${[78, 112, 148, 182].map((x, i) => pic('fire', x, i % 3 ? 164 : 158, 40, 52)).join('')}</g>` : '';
  return svg('0 0 300 290', `<ellipse cx="150" cy="287" rx="118" ry="13" fill="#50260a" opacity=".38" style="filter:blur(5px)"/>${pic('stove', 40, 128, 220, 168)}${flame}${pic('pot_' + kind, 14, 20, 272, 189)}${s.bowl || s.burnt ? '' : tops(s.tops, 150, 86, 78, 34, s.tops.length > 2 ? 58 : 66)}${bub}${boil ? STEAM(150, 36) : ''}${smoke}`, 'low');
}

// ---------- 그릇 ----------
const bowlArt = (list, opt = {}) => svg('0 0 170 146', `${pic('bowl', 0, 0, 170, 146)}${tops(list, 85, 58, 58, 32, list.length > 2 ? 48 : 56)}
  ${opt.no ? `<g transform="translate(146 26)"><circle r="25" fill="#fff" stroke="#d92b2b" stroke-width="5"/>${food(opt.no, 34)}<path d="M-17 17L17-17" stroke="#d92b2b" stroke-width="5"/></g>` : ''}`);

// ---------- 손님과 로이 ----------
const PETS = { bear: { name: '곰' }, dog: { name: '강아지' }, cat: { name: '고양이' }, panda: { name: '판다' }, pig: { name: '돼지' }, rabbit: { name: '토끼' } };
const petArt = (kind, face = 'normal') => svg('0 0 888 1171', pic(`${kind}_${face}`, 0, 0, 888, 1171), 'pet');
const robotArt = (face = 'normal') => svg('0 0 742 1110', pic(`robot_${face}`, 0, 0, 742, 1110), 'pet');

// ---------- 장난감 ----------
const TOYS = {
  robot: { name: '변신 로봇', eul: '변신 로봇을' },
  teddy: { name: '곰 인형', eul: '곰 인형을' },
  car: { name: '경주차', eul: '경주차를' },
};
const toyArt = k => svg('0 0 120 120', pic('toy_' + k, 4, 4, 112, 112), 'toy');

// ---------- 카드 그림 ----------
const ICON = {
  auto: pic('clock', 2, 2, 60, 60),
  boilW: pic('pot_water', 1, 18, 62, 44) + STEAM(32, 22, .34),
  boilR: pic('pot_ramen', 1, 18, 62, 44) + STEAM(32, 22, .34),
};
for (const k of ['water', 'fire', 'noodle', 'soup', 'bowl', 'egg', 'cheese', 'tteok', 'mandu']) ICON[k] = pic(k, 2, 2, 60, 60);
const icon = k => svg('0 0 64 64', ICON[k]);

// 처음 나올 때 깜빡이지 않게 미리 불러 둠
const READY_IMG = ['home', ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => 'how_' + i), 'wall', 'counter', 'stove', 'fire', 'bill', 'sun', 'moon', 'bowl', 'clock', 'water', 'noodle', 'soup', 'egg', 'cheese', 'tteok', 'mandu',
  ...['empty', 'water', 'soup', 'wnoodle', 'ramen', 'burnt'].map(k => 'pot_' + k), ...[...Object.keys(PETS), 'robot'].flatMap(k => FACES.map(f => `${k}_${f}`)), ...Object.keys(TOYS).map(k => 'toy_' + k)]
  .map(n => { const i = new Image(); i.src = `img/${n}.webp`; i.decode?.().catch(() => {}); return i; });
const UI = {
  help: '<path d="M32 16C24 9 14 9 7 11v40c8-2 17-2 25 5 8-7 17-7 25-5V11c-7-2-17-2-25 5z" fill="currentColor"/><path d="M32 18v34" stroke="#fff" stroke-width="4"/>',
  home: '<path d="M32 8L8 30h7v24h13V40h8v14h13V30h7z" fill="currentColor"/>',
  hint: '<path d="M32 6a19 19 0 0 0-11 34c3 2 3 4 3 7h16c0-3 0-5 3-7A19 19 0 0 0 32 6z" fill="#ffc62e"/><path d="M25 52h14M28 58h8" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
  on: '<path d="M10 25h10l14-12v38L20 39H10z" fill="currentColor"/><path d="M42 24q7 8 0 16M49 17q13 15 0 30" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round"/>',
  off: '<path d="M10 25h10l14-12v38L20 39H10z" fill="currentColor"/><path d="M43 25l14 14M57 25L43 39" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
};
const ui = k => svg('0 0 64 64', UI[k]);
