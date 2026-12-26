// 카드, 손님, 요리 규칙 (화면과 상관없는 부분)
const CARDS = {
  water:  { t: '냄비에 물 붓기', c: 'do' },
  fire:   { t: '불 켜기', c: 'do' },
  boilW:  { t: '물이 끓는다면?', c: 'if' },
  noodle: { t: '면 넣기', c: 'put' },
  soup:   { t: '스프 넣기', c: 'put' },
  egg:    { t: '달걀 넣기', c: 'top' },
  cheese: { t: '치즈 넣기', c: 'top' },
  tteok:  { t: '떡 넣기', c: 'top' },
  mandu:  { t: '만두 넣기', c: 'top' },
  boilR:  { t: '라면이 끓는다면?', c: 'if' },
  auto:   { t: '라면이 끓는다면? 저절로 불 끄기', c: 'if auto' },
  bowl:   { t: '그릇에 담기', c: 'do' },
};
const TOPS = ['egg', 'cheese', 'tteok', 'mandu'];

const NAME = '로이';            // 로봇 이름: 여기만 고치면 화면 전체가 바뀜
const OPEN_SEC = 300;           // 장사 시간(초)
const GIFT_AT = 4;              // 손님을 이만큼 받으면 '저절로 불 끄기' 카드를 줌
const BASE = ['water', 'fire', 'boilW', 'noodle', 'soup', 'boilR', 'bowl'];
const word = id => CARDS[id].t.replace(' 넣기', '');
const AND = { egg: '달걀이랑', cheese: '치즈랑', tteok: '떡이랑', mandu: '만두랑' };
const NOT = { egg: '달걀은', cheese: '치즈는', tteok: '떡은', mandu: '만두는' };
const isOff = id => id === 'boilR' || id === 'auto';
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 난이도 5단계: 손님이 올수록 어려워짐. 여기 숫자만 고치면 됨
// from: 몇 번째 손님부터(0이 첫 손님) / tops: 재료 수 / seq: 재료 차례까지 지키는 주문이 나올 확률
// mess: 카드가 떨어지거나 섞일 확률, drop: 떨어지는 수, mix: 섞이는 수 / many: 여러 그릇일 확률, max: 최대 그릇
const LEVELS = [
  { from: 0,  tops: [1],       seq: 0,   mess: 1,  drop: 2, mix: 0, many: 0,   max: 1 },
  { from: 2,  tops: [1, 2, 2], seq: 0,   mess: .7, drop: 3, mix: 2, many: 0,   max: 1 },
  { from: 5,  tops: [2],       seq: .7,  mess: .7, drop: 3, mix: 2, many: .45, max: 3 },
  { from: 8,  tops: [2, 3],    seq: .8,  mess: .9, drop: 4, mix: 3, many: .5,  max: 4 },
  { from: 11, tops: [3],       seq: 1,   mess: 1,  drop: 5, mix: 4, many: .6,  max: 4 },
];
const levelOf = k => LEVELS.filter(v => k >= v.from).length;

// k번째(0부터) 손님의 주문을 무작위로 만듦. last: 앞 손님 주문, prog: 앞 손님 때 놓은 카드(그대로 남음)
function nextOrder(k, last, prog, pets) {
  const lv = levelOf(k), L = LEVELS[lv - 1], pet = pick(pets.filter(p => !last || p !== last.pet));
  if (k === 0) return { lv, pet, tops: [], n: 1, say: '라면 한 그릇 주세요!', start: [null, 'fire', null, null, 'soup', 'boilR', null] };
  let tops;
  do { tops = mix(TOPS).slice(0, pick(L.tops)); }
  while (tops.length === last.tops.length && tops.every(t => last.tops.includes(t)));
  const n = k === GIFT_AT ? 2 : Math.random() < L.many ? 2 + rnd(L.max - 1) : 1;
  const seq = tops.length > 1 && (k === LEVELS[2].from || Math.random() < L.seq);
  const gone = last.tops.filter(t => !tops.includes(t)), no = !seq && gone.length && Math.random() < .5 ? pick(gone) : undefined;

  // 앞 손님 카드를 그대로 두고, 재료가 더 필요하면 불 끄기 앞에 빈칸을 넣음
  const start = prog.filter(Boolean), more = tops.length - start.filter(c => TOPS.includes(c)).length;
  if (more > 0) start.splice(start.findIndex(isOff), 0, ...Array(more).fill(null));
  // 카드가 떨어지거나 섞임 → 순서를 다시 생각해 보기 (새 카드를 받는 손님 때는 쉬어 감)
  let note = '';
  if (k !== GIFT_AT && Math.random() < L.mess) {
    const at = mix(start.map((c, i) => c && !TOPS.includes(c) ? i : -1).filter(i => i >= 0));
    if (!L.mix || Math.random() < .5) {
      at.slice(0, L.drop).forEach(i => start[i] = null);
      note = '앗,\u00a0카드가\u00a0떨어졌어요!';
    } else {
      const spots = at.slice(0, L.mix), cards = spots.map(i => start[i]);
      let turn = 0;   // 섞었는데 우연히 맞는 순서면 다시 섞음
      do { if (turn++ > 20) { spots[0] = start.indexOf('water'); spots[1] = start.indexOf('fire'); spots.length = 2; cards.splice(0, 9, 'water', 'fire'); }
        const m = turn > 20 ? ['fire', 'water'] : mix(cards); spots.forEach((s, i) => start[s] = m[i]);
      } while (firstWrong(start.filter(c => c && !TOPS.includes(c)), { tops: [] }) < 0);
      note = '앗, 카드가 뒤섞였어요!';
    }
  }
  const many = ['', '', '두\u00a0그릇', '세\u00a0그릇', '네\u00a0그릇'][n];
  const say = seq
    ? `${word(tops[0])} 먼저, 그다음 ${tops.slice(1).map(word).join(', ')} 차례로 넣어 주세요!${many ? ` ${many}이요!` : ''}`
    : `${tops.map((t, i) => i < tops.length - 1 ? AND[t] : word(t)).join(' ')} 라면 ${many ? many + ' ' : ''}주세요!${no ? ` ${NOT[no]}\u00a0빼\u00a0주세요!` : ''}`;
  return { lv, pet, tops, n, no, seq, say, note, start };
}

const newPot = () => ({ water: false, fire: false, hot: false, noodle: false, soup: false, tops: [], done: false, bowl: false, burnt: false });

// 카드 한 장을 해 봄. 잘되면 '', 안 되면 까닭을 돌려줌
function step(s, id) {
  if (s.bowl) return '벌써 그릇에 담았어요. 담기는 맨 끝이에요!';
  if (s.done && id !== 'bowl' && id !== 'cheese') return '불을 끈 다음이에요. 끓기 전에 해야 해요!';
  if (id === 'water') { s.water = true; return ''; }
  if (id === 'fire') { s.fire = true; if (!s.water) { s.burnt = true; return '물이 없어서 냄비가 까맣게 탔어요!'; } return ''; }
  if (id === 'boilW') {
    if (!s.water) return '냄비에 물이 없어요!';
    if (!s.fire) return '불을 안 켜서 물이 안 끓어요!';
    s.hot = true; return '';
  }
  if (id === 'soup') { if (!s.water) return '물도 없는데 스프를 넣었어요!'; s.soup = true; return ''; }
  if (id === 'noodle' || TOPS.includes(id)) {
        if (!s.water) return `물도 없는데 ${CARDS[id].t}를 했어요!`;
    if (!s.hot) return '물이 아직 안 끓었어요. 끓을 때까지 기다려요!';
    if (id === 'noodle') s.noodle = true; else s.tops.push(id);
    return '';
  }
  if (id === 'boilR' || id === 'auto') {
    if (!s.water) return '냄비에 물이 없어요!';
    if (!s.fire) return '불을 안 켜서 안 끓어요!';
    if (!s.hot) return '물이 끓는지 먼저 봐야 해요!';
    if (!s.noodle) return '면이 없어요. 면을 먼저 넣어요!';
    return '';   // 불 끄기는 화면의 시계에서 → s.done
  }
  if (!s.noodle) return '면이 없는데 그릇에 담았어요!';
  if (!s.done) return '아직 덜 익었어요. 딱딱해요, 와드득!';
  s.bowl = true; return '';
}
// 손님이 먹어 봄
function taste(s, g) {
  if (!s.bowl) return '라면이 아직 냄비에 있어요!';
  if (!s.soup) return '스프가 없어서 맛이 밍밍해요!';
  if (g.no && s.tops.includes(g.no)) return `${NOT[g.no]} 빼 달라고 했어요!`;
  if (g.tops.some(t => !s.tops.includes(t))) return '주문한 재료가 빠졌어요!';
  if (s.tops.some(t => !g.tops.includes(t))) return '주문하지 않은 재료가 들어갔어요!';
  if (g.seq && s.tops.some((t, i) => t !== g.tops[i])) return '재료를 넣는 차례가 달라요! 주문표를 봐요';
  return '';
}
// 잘못 놓은 재료 카드의 칸 번호: 주문에 없는 재료, 없으면 차례가 다른 재료
function badTop(prog, g) {
  const x = prog.findIndex(c => TOPS.includes(c) && !g.tops.includes(c));
  if (x >= 0 || !g.seq) return x;
  let n = 0;
  return prog.findIndex(c => TOPS.includes(c) && c !== g.tops[n++]);
}
// 힌트용: 끝까지 해 보고 처음 틀린 칸 번호(-1이면 모두 맞음)
function firstWrong(prog, g) {
  const s = newPot();
  for (let i = 0; i < prog.length; i++) {
    if (!prog[i]) continue;
    if (step(s, prog[i])) return i;
    if (prog[i] === 'boilR' || prog[i] === 'auto') { s.done = true; s.fire = false; }
  }
  if (!taste(s, g)) return -1;
  return badTop(prog, g);
}
if (typeof module !== 'undefined') module.exports = { CARDS, TOPS, BASE, isOff, nextOrder, newPot, step, taste, firstWrong };
