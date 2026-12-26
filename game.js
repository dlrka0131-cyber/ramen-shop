{
const $ = id => document.getElementById(id);
const COOK = 10, READY = 5;   // 불 시계: 10초, 5초부터 끌 수 있음
const KEY = 'ramenShop2';
const CNT = ['', '한', '두', '세', '네', '다섯'];
const PRICE = { car: 5000, teddy: 10000, robot: 15000 };
const won = n => (n * 1000).toLocaleString() + '원';
const TITLE = `${NAME}의 라면가게`;
document.title = TITLE;

let save = { best: 0, toys: [], muted: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

let g0 = null, k = 0, prog = [], times = 1, sold = 0, hasAuto = false;       // 지금 주문, 손님 차례, 놓은 카드, 판 그릇
let running = false, busy = false, rid = 0, pot = newPot(), face = 'normal', cooked = 0;
let total = OPEN_SEC, left = OPEN_SEC, open = false, warned = false;          // 장사 시간
let cook = null;   // 불 시계가 도는 동안 { t, tap }

// ---------- 소리 ----------
let actx;
function beep(notes, type = 'triangle', len = .1, vol = .15) {
  if (save.muted) return;
  try {
    actx ||= new AudioContext();
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * len;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len * 1.6);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + len * 1.7);
    });
  } catch (e) {}
}
function say(t, mood = '') { $('say').textContent = t; $('say').className = mood; }
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- 그리기 ----------
const G = () => g0;
const cardHTML = (id, attr = '', cls = '') => `<button class="card ${CARDS[id].c} ${cls}" data-id="${id}" ${attr}>${icon(id)}<span>${CARDS[id].t}</span></button>`;

const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function drawTime() {
  const s = Math.ceil(left);
  $('left').textContent = mmss(s); $('sun').style.left = (1 - left / total) * 100 + '%';
  document.body.classList.toggle('hurry', open && left <= 30);
}
function drawTop() {
  $('goal').innerHTML = `<b>${won(sold)}</b><span>${sold}그릇</span>`;
  $('homeBtn').innerHTML = `${ui('home')}<span>처음으로</span>`; $('helpBtn').innerHTML = ui('help'); $('hintBtn').innerHTML = ui('hint'); $('soundBtn').innerHTML = ui(save.muted ? 'off' : 'on');
}
function drawTicket() {
  const g = G(), names = g.tops.map(word).join(g.seq ? ' → ' : ' + ');
  $('ticket').innerHTML = `<h2>주문표</h2><i class="stars" title="난이도">${'★'.repeat(g.lv)}</i><div>${bowlArt(g.tops, { no: g.no })}${g.n > 1 ? `<b>×${g.n}</b>` : ''}</div><p>${names || '기본'} 라면</p>`;
}
function drawShop(eat) {
  const g = G(), one = f => `<div class="who">${petArt(g.pet, f)}${eat ? bowlArt(g.tops) : ''}</div>`;
  $('guest').innerHTML = one(face).repeat(g.n);
  $('guest').className = g.n > 1 ? (g.n > 2 ? 'two many' : 'two') : '';
  $('robot').innerHTML = robotArt(face);
  $('pot').innerHTML = potArt(pot);
}
function drawDesk() {
  const g = G(), all = [...BASE, ...(hasAuto ? ['auto'] : []), ...TOPS].filter(id => !prog.includes(id));
  $('shelf').innerHTML = all.map(id => cardHTML(id)).join('');
  const list = prog.map((id, i) => `<li data-slot="${i}" class="${id ? '' : 'empty'}">${id ? cardHTML(id) : '<span>빈칸</span>'}</li>`).join('');
  $('track').innerHTML = g.n > 1 ? `<div class="loop"><button id="times" aria-label="반복 횟수 바꾸기">반복하기 <b>${times}번</b></button><ol>${list}</ol></div>` : `<ol>${list}</ol>`;
  const full = !BASE.some(c => isOff(c) ? !prog.some(isOff) : !prog.includes(c));
  $('runBtn').textContent = running ? '멈추기' : '시작';
  $('runBtn').className = 'btn' + (running ? ' stop' : full ? ' ready' : '');
  $('clearBtn').disabled = $('helpBtn').disabled = $('hintBtn').disabled = running || busy; $('runBtn').disabled = busy;
  $('desk').className = running || busy ? 'busy' : '';
}
const li = i => $('track').querySelector(`[data-slot="${i}"]`);

// ---------- 장사 시간 ----------
let lastT = performance.now();
setInterval(() => {
  const now = performance.now(), d = (now - lastT) / 1000; lastT = now;
  if (!open || document.hidden || !$('modal').hidden || !$('home').hidden) return;   // 창이 떠 있으면 시간도 멈춤
  left = Math.max(0, left - Math.min(d, 1)); drawTime();
  if (left <= 30 && !warned) { warned = true; beep([880, 660, 880], 'triangle', .12); if (!running && !busy) say('이제 30초 남았어요!', 'warn'); }
  if (left <= 0 && !running && !busy) closeShop();   // 끓이던 라면은 끝까지 팔게 둠
}, 200);
function openShop() {
  rid++; stopCook(); running = busy = false;
  k = 0; prog = []; sold = 0; hasAuto = false; g0 = null; left = total; warned = false; open = true;
  $('home').hidden = true; $('modal').hidden = true;
  nextGuest();
}

// ---------- 손님 ----------
function nextGuest() {
  if (left <= 0) return closeShop();
  g0 = nextOrder(k, g0, prog, Object.keys(PETS)); prog = [...g0.start];
  rid++; stopCook(); running = busy = false; times = 1; cooked = 0; face = 'normal'; pot = newPot();
  $('pop').hidden = true;
  drawTop(); drawTime(); drawTicket(); drawShop(); drawDesk();
  $('guest').classList.remove('in'); void $('guest').offsetWidth; $('guest').classList.add('in');
  if (k === GIFT_AT) { hasAuto = true; drawDesk(); gift(); } else hello();
}
const hello = () => say(G().say + (G().note ? ' ' + G().note : ''), G().note ? 'note' : '');
function gift() {
  modal(`<div class="prize">${icon('auto')}</div><h2>새 카드를 받았어요!</h2><p><b>라면이 끓는다면? 저절로 불 끄기</b><br>‘라면이 끓는다면?’ 카드를 빼고 이 카드를 놓아 봐요.<br>${NAME}가 냄비를 지켜보다가 불을 꺼 줘요.</p><button class="btn ready" id="ok">좋아요</button>`);
  $('ok').onclick = () => { $('modal').hidden = true; hello(); };
}
function modal(html, cls = '') { $('modal').innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div>`; $('modal').hidden = false; $('modal').querySelector('button')?.focus({ preventScroll: true }); }

// ---------- 카드 놓기: 누르기와 끌기 ----------
function resetScene() { if (face !== 'normal' || pot.water || pot.fire || pot.burnt) { face = 'normal'; pot = newPot(); drawShop(); } $('pop').hidden = true; }
function place(id, from, to) {
  if (from != null && to == null) prog[from] = null;
  else if (from != null) [prog[from], prog[to]] = [prog[to], prog[from]];
  else if (to != null) prog[to] = id;
  else return;
  beep([to == null ? 420 : 660], 'triangle', .06);
  resetScene(); drawDesk();
}
let drag = null, skip = false;
$('desk').addEventListener('pointerdown', e => {
  const el = e.target.closest('.card');
  if (!el || running || busy || e.button) return;
  const s = el.closest('[data-slot]');
  drag = { el, id: el.dataset.id, from: s ? +s.dataset.slot : null, x: e.clientX, y: e.clientY, g: null };
});
const over = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]');
addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.g) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    const r = drag.el.getBoundingClientRect();
    drag.g = drag.el.cloneNode(true); drag.g.classList.add('ghost'); drag.g.style.width = r.width + 'px'; drag.g.style.height = r.height + 'px';
    drag.dx = drag.x - r.left; drag.dy = drag.y - r.top;
    document.body.append(drag.g); drag.el.classList.add('away');
  }
  drag.g.style.left = e.clientX - drag.dx + 'px'; drag.g.style.top = e.clientY - drag.dy + 'px';
  document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
  over(e)?.classList.add('over');
});
function endDrag(e, cancel) {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.g) return;
  d.g.remove(); d.el.classList.remove('away');
  document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
  skip = true; setTimeout(() => skip = false, 50);
  if (cancel) return;
  const t = over(e), to = t ? +t.dataset.slot : null;
  if (to === d.from && to != null) return;
  place(d.id, d.from, to);
}
addEventListener('pointerup', e => endDrag(e));
addEventListener('pointercancel', e => endDrag(e, true));
$('desk').addEventListener('click', e => {
  if (skip || running || busy) return;
  if (e.target.closest('#times')) { times = times % 5 + 1; beep([500 + times * 100]); resetScene(); drawDesk(); $('times').focus({ preventScroll: true }); return; }
  const el = e.target.closest('.card'); if (!el) return;
  const s = el.closest('[data-slot]');
  if (s) return place(el.dataset.id, +s.dataset.slot, null);
  const i = prog.indexOf(null);
  if (i < 0) return say('빈칸이 없어요. 놓인 카드를 누르면 빠져요', 'warn');
  place(el.dataset.id, null, i);
});
$('clearBtn').onclick = () => { prog = [...G().start]; times = 1; resetScene(); drawDesk(); hello(); };
$('runBtn').onclick = () => busy ? 0 : running ? halt() : run();
$('hintBtn').onclick = () => {
  if (running || busy || !open) return;
  document.querySelectorAll('.glow').forEach(x => x.classList.remove('glow'));
  const g = G(), extra = prog.findIndex(c => TOPS.includes(c) && !g.tops.includes(c));
  if (extra >= 0) { li(extra).classList.add('glow'); return say('주문표에 없는 재료예요. 눌러서 빼요'); }
  const need = [...BASE, ...g.tops].find(c => isOff(c) ? !prog.some(isOff) : !prog.includes(c));
  if (need) { $('shelf').querySelector(`[data-id="${need}"]`).classList.add('glow'); return say('반짝이는 카드가 필요해요'); }
  const bad = firstWrong(prog, g);
  if (bad >= 0) { li(bad).classList.add('glow'); return say('반짝이는 카드의 차례를 다시 봐요'); }
  if (g.n > 1 && times !== g.n) { $('times').classList.add('glow'); return say('몇 그릇인지 주문표를 봐요'); }
  $('runBtn').classList.add('glow'); say('다 됐어요. 시작을 눌러요!');
};

// ---------- 로봇이 카드대로 하기 ----------
function halt() { rid++; stopCook(); running = false; pot = newPot(); face = 'normal'; drawShop(); drawDesk(); if (left <= 0) return closeShop(); say('카드를 다시 살펴봐요'); }
async function run() {
  // 재료 칸은 비어 있어도 되지만, 꼭 필요한 카드가 빠졌으면 먼저 알려 줌
  if (BASE.some(c => isOff(c) ? !prog.some(isOff) : !prog.includes(c))) {
    prog.forEach((c, i) => { if (!c) { li(i).classList.remove('shake'); void li(i).offsetWidth; li(i).classList.add('shake'); } });
    beep([300, 250]); return say('빈칸을 먼저 채워요', 'warn');
  }
  const id = ++rid, g = G(); running = true; cooked = 0; face = 'normal'; $('pop').hidden = true; drawDesk();
  const alive = () => rid === id;
  for (let n = 0; n < times; n++) {
    pot = newPot(); drawShop();
    if (g.n > 1) { say(`${n ? CNT[n + 1] : '첫'} 번째 그릇!`); await sleep(500); if (!alive()) return; }
    for (let i = 0; i < prog.length; i++) {
      const c = prog[i]; if (!c) continue;
      document.querySelectorAll('.on-air').forEach(x => x.classList.remove('on-air'));
      li(i).classList.add('on-air'); li(i).scrollIntoView({ block: 'nearest' });
      $('robot').classList.remove('act'); void $('robot').offsetWidth; $('robot').classList.add('act');
      say(CARDS[c].t);
      const bad = step(pot, c);
      if (c === 'boilW' && !bad) { await sleep(n ? 100 : 350); if (!alive()) return; beep([300, 360, 420], 'sine', .08); }
      drawPot();
      if (!bad) beep([520], 'triangle', .07, .1);
      await sleep(bad ? 500 : n ? 220 : 480); if (!alive()) return;
      if (bad) return fail(bad, i);
      if (c === 'boilR' || c === 'auto') {
        const ok = await fireClock(c === 'auto', alive, n ? 5 : 2); if (!alive()) return;
        if (!ok) { pot.burnt = true; pot.hot = false; drawPot(); return fail('앗, 라면이 까맣게 탔어요! 시계를 잘 봐요', i); }
        pot.done = true; pot.fire = false; drawPot(); beep([660, 880]); say(c === 'auto' ? `${NAME}가 저절로 불을 껐어요!` : '딱 맞게 불을 껐어요!');
        await sleep(n ? 300 : 600); if (!alive()) return;
      }
    }
    const bad = taste(pot, g);
    if (bad) return fail(bad, badTop(prog, g));
    cooked++;
  }
  if (cooked < g.n) return fail(`${CNT[cooked]} 그릇뿐이에요. 못 먹는 친구가 있어요!`, 'times');
  if (cooked > g.n) return fail(`${CNT[g.n]} 그릇만 시켰는데 라면이 남아요!`, 'times');
  win();
}
function drawPot() { $('pot').innerHTML = potArt(pot); }

// 불 시계: 앞 5초는 끓는 중, 뒤 5초(초록)에 냄비를 눌러 불 끄기
function fireClock(auto, alive, fast) {
  return new Promise(res => {
    $('clock').hidden = false; $('pot').disabled = auto; $('shop').classList.add('cooking');
    if (!auto) $('pot').focus({ preventScroll: true });
    say(auto ? `${NAME}가 냄비를 지켜봐요` : '보글보글… 초록색이 될 때까지 기다려요');
    const end = ok => { stopCook(); res(ok); };
    cook = { t: 0, tap() { if (cook.t < READY) { beep([300, 260]); say('아직 덜 익었어요. 조금만 더!', 'warn'); } else end(true); } };
    let last = performance.now(), told = false;
    const tick = now => {
      if (!alive()) { stopCook(); return res(false); }
      if (!cook) return;
      if (!$('modal').hidden) { last = now; return requestAnimationFrame(tick); }
      cook.t += Math.min(.1, Math.max(0, now - last) / 1000) * (auto ? fast : 1); last = now;
      $('clock').style.setProperty('--a', Math.min(1, cook.t / COOK) * 360 + 'deg');
      if (cook.t >= READY && !told) {
        told = true; $('shop').classList.add('ready'); beep([880, 1175, 880, 1175], 'triangle', .09);
        if (!auto) say('다 됐어요! 냄비를 눌러 불을 꺼요!', 'go');
      }
      if (auto && cook.t >= READY + 1.2) return end(true);
      if (cook.t >= COOK) return end(false);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function stopCook() { cook = null; $('clock').hidden = true; $('pot').disabled = true; $('shop').classList.remove('cooking', 'ready'); }
$('pot').onclick = () => cook?.tap();

function fail(msg, at) {
  running = false; face = 'sad'; drawShop(); drawDesk();
  if (left <= 0) { say(msg, 'warn'); busy = true; drawDesk(); const id = rid; return setTimeout(() => { if (rid === id) closeShop(); }, 2200); }
  if (at === 'times') $('times').classList.add('bad'); else if (at >= 0) li(at).classList.add('bad');
  beep([392, 330, 262], 'triangle', .16); say(msg, 'warn');
  $('pop').innerHTML = '<button class="btn ready" id="again">다시 해 보기</button>'; $('pop').hidden = false;
  $('again').onclick = () => { resetScene(); drawDesk(); say('카드를 고치고 시작을 눌러요'); };
}

// ---------- 맛있게 먹고 돈 내기 ----------
async function win() {
  const id = rid, g = G();
  running = false; busy = true; drawDesk();   // 돈을 받을 때까지 카드 칸은 잠가 둠
  face = 'happy'; drawShop(true); $('robot').innerHTML = robotArt('happy');
  document.querySelectorAll('.on-air').forEach(x => x.classList.remove('on-air'));
  beep([523, 659, 784, 1047], 'triangle', .1); say('냠냠! 맛있어요! 돈을 눌러서 받아요', 'go');
  await sleep(700); if (rid !== id) return;
  $('pop').innerHTML = `<div class="pay">${'<button class="won"><b>1,000원</b></button>'.repeat(g.n)}</div>`; $('pop').hidden = false;
  let got = 0;
  $('pop').querySelectorAll('.won').forEach(b => b.onclick = async () => {
    b.disabled = true; got++; sold++; beep([880, 1320], 'triangle', .08); drawTop();
    $('goal').classList.remove('up'); void $('goal').offsetWidth; $('goal').classList.add('up');
    if (got < g.n) return;
    k++; await sleep(500); if (rid === id) nextGuest();
  });
}

// ---------- 문 닫기: 오늘 번 돈 ----------
function closeShop() {
  if (!open) return;
  open = false; rid++; stopCook(); running = busy = false; drawTime(); $('pop').hidden = true;
  const isBest = sold > save.best; if (isBest) save.best = sold; keep();
  const cash = sold * 1000, can = Object.keys(PRICE).some(t => PRICE[t] <= cash);
  beep([523, 659, 784, 1047, 1319], 'triangle', .13);
  modal(`${isBest ? confetti() : ''}<h2>오늘 장사 끝!</h2><p class="sum">${won(sold)}</p>
    <p>손님 ${k}팀에게 라면 ${sold}그릇을 팔았어요</p>
    ${isBest ? '<p class="newbest">새로운 최고 기록!</p>' : `<p>최고 기록 ${won(save.best)}</p>`}
    <p id="buyMsg">${can ? '번 돈으로 장난감 하나를 골라요' : `${PRICE.car.toLocaleString()}원부터 장난감을 살 수 있어요`}</p>
    <div class="toys">${Object.keys(PRICE).map(t => `<button data-toy="${t}" ${PRICE[t] > cash ? 'disabled' : ''}>${toyArt(t)}${TOYS[t].name}<small>${PRICE[t].toLocaleString()}원</small></button>`).join('')}</div>
    <div class="nav"><button class="btn plain" id="toHome">첫 화면</button><button class="btn ready" id="more">다시 장사하기</button></div>`, 'end');
  $('more').focus({ preventScroll: true });
  $('modal').querySelectorAll('[data-toy]').forEach(b => b.onclick = () => {
    const t = b.dataset.toy; if (!save.toys.includes(t)) save.toys.push(t); keep();
    $('modal').querySelectorAll('[data-toy]').forEach(x => x.disabled = x !== b); b.onclick = null; b.classList.add('mine');
    beep([660, 880, 1175], 'triangle', .1); $('buyMsg').textContent = `${TOYS[t].eul} 샀어요!`;
  });
  $('more').onclick = openShop; $('toHome').onclick = goHome;
}
const confetti = () => `<div class="conf">${Array.from({ length: 24 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 8) * .15}s;background:${['#e2452f', '#ffc62e', '#2c7fb8', '#4f9d69'][i % 4]}"></i>`).join('')}</div>`;

// ---------- 설명서 ----------
const card0 = id => `<li data-slot="x"><div class="card ${CARDS[id].c}">${icon(id)}<span>${CARDS[id].t}</span></div></li>`;
const full = { ...newPot(), water: true, fire: true, hot: true, noodle: true, soup: true, tops: ['egg'] };
const HOW = [['do', '냄비에 물 붓기'], ['do', '불 켜기'], ['if', '물이 끓는다면?'], ['put', '면 넣기'], ['put', '스프 넣기'], ['top', '달걀 넣기'], ['if', '라면이 끓는다면?'], ['do', '그릇에 담기']];
const BOOK = [
  ['라면은 이렇게 끓여요', '1번부터 8번까지 차례대로!', () => `<ol class="how">${HOW.map(([c, t], i) => `<li><img src="img/how_${i + 1}.webp" alt=""><b class="${c}">${i + 1}. ${t}</b></li>`).join('')}</ol>`],
  ['주문표를 봐요', '손님이 어떤 라면을 시켰는지<br>주문표를 잘 봐요.', () => `<div class="art">${petArt('bear')}</div><div class="slip"><h3>주문표</h3>${bowlArt(['egg'])}달걀 라면</div>`],
  ['카드를 차례대로 놓아요', `카드를 눌러서 순서를 만들어요.<br>${NAME}는 카드 순서 그대로 움직여요.`, () => `<ol>${['water', 'fire', 'boilW'].map(card0).join('')}</ol><div class="art">${robotArt('normal')}</div>`],
  ['초록색일 때 불을 꺼요', '시작을 누르면 라면을 끓여요.<br>시계가 초록색이 되면 냄비를 눌러요!', () => `<div class="dial"><i class="hand"></i></div><div class="art">${potArt(full)}</div>`],
  ['다음 손님은 카드를 고쳐요', '놓은 카드는 그대로 남아 있어요.<br>필요 없는 카드는 눌러서 빼고, 달라진 재료만 바꿔요.', () => `<ol class="swap">${card0('egg')}</ol><span class="x">→</span><ol class="swap">${card0('cheese')}</ol>`],
  ['화살표가 있으면 차례대로', '손님이 올수록 주문이 어려워져요.<br>화살표가 있으면 재료도 차례대로 넣어요.', () => `<div class="slip"><h3>주문표</h3>${bowlArt(['tteok', 'egg'])}떡 → 달걀 라면</div><ol>${['tteok', 'egg'].map(card0).join('')}</ol>`],
  ['5분 동안 많이 팔아요', '한 그릇에 천 원이에요. 여러 그릇은 반복하기로!<br>해가 달에 닿으면 문을 닫아요.', () => `<div class="art">${bowlArt([])}</div><span class="x">=</span><div class="won"><b>1,000원</b></div>`],
];
function manual(starting, p = 0) {
  const [t, d, pic] = BOOK[p], end = p === BOOK.length - 1;
  modal(`<h2>${t}</h2><div class="pic">${pic()}</div><p>${d}</p><div class="dots">${BOOK.map((_, i) => `<i class="${i === p ? 'on' : ''}"></i>`).join('')}</div>
    <div class="nav">${p ? '<button class="btn plain" id="prev">이전</button>' : ''}<button class="btn ready" id="fwd">${!end ? '다음' : starting ? '가게 열기' : '다 봤어요'}</button>${end ? '' : `<button class="btn plain" id="skip">${starting ? '바로 시작' : '닫기'}</button>`}</div>`, p ? 'book' : 'book first');
  $('fwd').focus({ preventScroll: true });
  const done = () => { if (starting) openShop(); else $('modal').hidden = true; };
  $('fwd').onclick = () => end ? done() : manual(starting, p + 1);
  if (p) $('prev').onclick = () => manual(starting, p - 1);
  if (!end) $('skip').onclick = done;
}
$('helpBtn').onclick = () => manual(false);

// ---------- 첫 화면 ----------
function goHome() {
  rid++; stopCook(); running = busy = open = false; $('home').hidden = false; $('modal').hidden = true; drawTime();
  $('home').innerHTML = `<div class="street"><h1 class="sr">${TITLE}</h1><button id="open" aria-label="장사 시작"></button>
    <div class="street-toys">${save.toys.map(toyArt).join('')}</div></div>`;
  $('open').onclick = () => manual(true);
}
$('homeBtn').onclick = () => {
  if (!open) return goHome();
  modal('<h2>장사를 그만할까요?</h2><p>지금까지 번 돈은 사라져요</p><div class="nav"><button class="btn ready" id="stay">계속하기</button><button class="btn plain" id="leave">그만하기</button></div>');
  $('stay').onclick = () => { $('modal').hidden = true; }; $('leave').onclick = goHome;
};
$('soundBtn').onclick = () => { save.muted = !save.muted; keep(); drawTop(); beep([700]); };

// 선생님용: 주소 끝에 #60 처럼 붙이면 그 초만큼만 장사 (시험해 볼 때)
const m = /^#(\d+)$/.exec(location.hash); if (m && +m[1]) total = left = +m[1];
drawTop(); goHome();
}
