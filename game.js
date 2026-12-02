// Бобёр в джунглях — one-tap раннер.
// Этап 1: бег, прыжки, монетки, препятствия.
// Этап 2: магазин — бонусы (ходули, брёвнышко, магнит, x2), шапка с пропеллером, шапки и очки.
(() => {
  'use strict';

  // ---------- Константы ----------
  const W = 960, H = 540;          // логическое разрешение
  const GROUND = 460;              // линия земли
  const BX = 190;                  // позиция бобра по X
  const GRAVITY = 2600;
  const JUMP_V = 900;
  const JUMP2_V = 820;
  const JUMP3_V = 760;
  const START_SPEED = 380;
  const MAX_SPEED = 760;
  const SPEED_GAIN = 7;            // px/s за секунду
  const PX_PER_METER = 50;
  const STILT_H = 100;             // высота ходулей
  const STILT_TIME = 30;           // сколько секунд за забег работают ходули
  const MAGNET_R = 190;
  const SAVE_KEY = 'jungleBeaver.save.v1';
  const MUTE_KEY = 'jungleBeaver.muted';
  const FONT = '"Trebuchet MS", "Arial Rounded MT Bold", system-ui, sans-serif';
  const OUT = '#3b2010';           // цвет обводки
  const MUTE_BTN = { x: W - 48, y: 12, w: 36, h: 36 };

  // ---------- Каталог магазина ----------
  // boost — расходники (лежат в инвентаре), hat/glasses — покупаются навсегда и надеваются
  const SHOP = [
    { id: 'stilts', kind: 'boost', name: 'Ходули', price: 100, give: 3,
      desc: `На 3 забега: первые ${STILT_TIME} сек шагаешь над препятствиями и ямами и собираешь монетки повыше` },
    { id: 'log', kind: 'boost', name: 'Брёвнышко', price: 5, give: 1,
      desc: 'Запасная жизнь: бобёр сгрызает препятствие или выпрыгивает из ямы' },
    { id: 'magnet', kind: 'boost', name: 'Магнит', price: 40, give: 1,
      desc: 'На 1 забег: монетки сами летят к бобру' },
    { id: 'double', kind: 'boost', name: 'Двойные монетки', price: 60, give: 1,
      desc: 'На 1 забег: каждая монетка считается за две' },
    { id: 'propeller', kind: 'hat', name: 'Шапка с пропеллером', price: 250,
      desc: 'Третий прыжок в воздухе, пока шапка надета' },
    { id: 'cap', kind: 'hat', name: 'Кепка', price: 20, desc: 'Просто стильно' },
    { id: 'viking', kind: 'hat', name: 'Шлем викинга', price: 120, desc: 'Бобёр-завоеватель' },
    { id: 'crown', kind: 'hat', name: 'Корона', price: 400, desc: 'Король джунглей' },
    { id: 'sunglasses', kind: 'glasses', name: 'Тёмные очки', price: 50, desc: 'Слишком крут для джунглей' },
    { id: 'pinkglasses', kind: 'glasses', name: 'Розовые очки', price: 80, desc: 'Мир прекрасен' },
  ];
  const BOOST_IDS = SHOP.filter((i) => i.kind === 'boost').map((i) => i.id);

  // ---------- Canvas ----------
  const canvas = document.getElementById('game');
  const stage = document.getElementById('stage');
  const ui = document.getElementById('ui');
  const mainCtx = canvas.getContext('2d');
  let ctx = mainCtx;               // подменяется при рисовании иконок магазина
  let scale = 1;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    scale = Math.min(innerWidth / W, innerHeight / H);
    canvas.style.width = W * scale + 'px';
    canvas.style.height = H * scale + 'px';
    stage.style.width = W * scale + 'px';
    stage.style.height = H * scale + 'px';
    ui.style.transform = `scale(${scale})`;
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    mainCtx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }
  addEventListener('resize', resize);
  resize();

  const bg = new Image();
  let bgReady = false;
  bg.onload = () => { bgReady = true; };
  bg.src = 'game-scene.jpg';

  // ---------- Сохранение ----------
  function loadSave() {
    const d = {
      coins: 0, best: 0,
      inv: Object.fromEntries(BOOST_IDS.map((id) => [id, 0])),
      owned: {}, hat: null, glasses: null,
    };
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && typeof s.coins === 'number') {
        d.coins = Math.max(0, s.coins | 0);
        d.best = Math.max(0, s.best | 0);
        if (s.inv) for (const id of BOOST_IDS) d.inv[id] = Math.max(0, s.inv[id] | 0);
        if (s.owned) for (const it of SHOP) if (it.kind !== 'boost' && s.owned[it.id]) d.owned[it.id] = true;
        if (d.owned[s.hat]) d.hat = s.hat;
        if (d.owned[s.glasses]) d.glasses = s.glasses;
      }
    } catch (e) { /* пусто */ }
    return d;
  }
  const save = loadSave();
  function writeSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* пусто */ }
  }

  // ---------- Звук (WebAudio, без файлов) ----------
  let actx = null;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* пусто */ }

  function initAudio() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    }
    if (actx.state === 'suspended') actx.resume();
  }
  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (!actx || muted) return;
    const t0 = actx.currentTime + delay;
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(actx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  const sfx = {
    coin() { tone(988, 0.07, 'square', 0.05); tone(1319, 0.14, 'square', 0.05, null, 0.06); },
    jump() { tone(330, 0.16, 'sine', 0.14, 660); },
    jump2() { tone(500, 0.16, 'sine', 0.14, 1000); },
    jump3() { tone(700, 0.18, 'sine', 0.12, 1400); },
    hit() { tone(240, 0.4, 'sawtooth', 0.1, 50); },
    fall() { tone(700, 0.7, 'triangle', 0.12, 90); },
    chomp() { for (let i = 0; i < 3; i++) tone(180 - i * 20, 0.06, 'square', 0.1, 90, i * 0.07); },
    buy() { tone(660, 0.08, 'square', 0.06); tone(880, 0.08, 'square', 0.06, null, 0.08); tone(1320, 0.18, 'square', 0.06, null, 0.16); },
    nope() { tone(200, 0.15, 'square', 0.06, 150); },
    crack() { tone(300, 0.25, 'sawtooth', 0.08, 120); },
  };

  // ---------- Состояние ----------
  // menu | play | paused | dying | over | shop
  let state = 'menu';
  let shopReturn = 'menu';
  let speed = 0, dist = 0, runCoins = 0, time = 0;
  let obstacles = [], pits = [], coins = [], particles = [], popups = [];
  let nextSpawn = 0, newBest = false, shake = 0, overAt = 0;
  let bgX = 0, groundX = 0, clock = 0;
  // активные бонусы текущего забега
  const run = { stilts: false, stiltT: 0, magnet: false, double: false, logsUsed: 0 };

  const beaver = {
    y: GROUND, vy: 0, onGround: true, jumps: 0, coyote: 0, buffer: 0,
    runT: 0, spin: 0, squash: 0, rot: 0, dieType: null, inv: 0,
  };

  const maxJumps = () => (save.hat === 'propeller' ? 3 : 2);
  const floorY = () => (run.stilts ? GROUND - STILT_H : GROUND);

  function reset() {
    speed = START_SPEED; dist = 0; runCoins = 0; time = 0;
    obstacles = []; pits = []; coins = []; particles = []; popups = [];
    nextSpawn = 520;
    newBest = false; shake = 0;
    Object.assign(run, { stilts: false, stiltT: 0, magnet: false, double: false, logsUsed: 0 });
    Object.assign(beaver, {
      y: GROUND, vy: 0, onGround: true, jumps: 0, coyote: 0, buffer: 0,
      spin: 0, squash: 0, rot: 0, dieType: null, inv: 0,
    });
  }

  // Начало забега: расходуем бонусы из инвентаря
  function startRun() {
    reset();
    if (save.inv.stilts > 0) { save.inv.stilts--; run.stilts = true; run.stiltT = STILT_TIME; beaver.y = GROUND - STILT_H; }
    if (save.inv.magnet > 0) { save.inv.magnet--; run.magnet = true; }
    if (save.inv.double > 0) { save.inv.double--; run.double = true; }
    writeSave();
    state = 'play';
  }

  // ---------- Ввод ----------
  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }
  function inRect(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* пусто */ }
  }

  function overReady() { return performance.now() - overAt > 600; }

  function press() {
    initAudio();
    switch (state) {
      case 'menu': startRun(); break;
      case 'paused': state = 'play'; break;
      case 'over': if (overReady()) startRun(); break;
      case 'play': doJump(); break;
    }
  }

  addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest && e.target.closest('#ui .btns, #shop')) return; // кнопки интерфейса
    if (state === 'shop') return;
    if (inRect(toCanvas(e), MUTE_BTN)) { initAudio(); toggleMute(); return; }
    e.preventDefault();
    press();
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (state === 'shop') {
      if (e.code === 'Escape') closeShop();
      if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
      return;
    }
    if (e.code === 'KeyM') { toggleMute(); return; }
    if (e.code === 'KeyS' && (state === 'menu' || (state === 'over' && overReady()))) { openShop(); return; }
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Enter') {
      e.preventDefault();
      if (!e.repeat) press();
    }
  });
  addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'play') state = 'paused';
  });

  // ---------- Прыжок ----------
  function doJump() {
    const b = beaver;
    if (b.onGround || b.coyote > 0) {
      b.vy = -JUMP_V; b.onGround = false; b.coyote = 0; b.jumps = 1;
      b.squash = -0.25;
      sfx.jump();
      dust(BX, GROUND, 6);
    } else if (b.jumps < maxJumps()) {
      b.jumps++;
      if (b.jumps === 2) { b.vy = -JUMP2_V; sfx.jump2(); } else { b.vy = -JUMP3_V; sfx.jump3(); }
      if (!run.stilts) b.spin = 1;
      puff(BX, b.y - 10);
    } else {
      b.buffer = 0.13; // нажал чуть раньше приземления — прыгнем сразу после
    }
  }

  // ---------- Генерация уровня ----------
  const rand = (a, b) => a + Math.random() * (b - a);

  function addCoin(x, y) { coins.push({ x, y, phase: Math.random() * 6.28, gone: false, mag: false }); }

  // Дуга монеток: центр cx, n штук, высота дуги height над baseY
  function coinArc(cx, n, spacing, baseY, height) {
    const mid = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const u = (i - mid) / mid;
      addCoin(cx + (i - mid) * spacing, baseY - height * (1 - u * u));
    }
  }

  function addObstacle(type, x) {
    const sizes = { log: [72, 40], rock: [52, 54], stump: [56, 86] };
    const [w, h] = sizes[type];
    obstacles.push({ type, x, w, h });
    return obstacles[obstacles.length - 1];
  }

  function pick(pool) {
    const total = pool.reduce((s, p) => s + p[1], 0);
    let r = Math.random() * total;
    for (const [name, wgt] of pool) { if ((r -= wgt) <= 0) return name; }
    return pool[0][0];
  }

  function spawnChunk() {
    const x0 = W + 60;
    const lvl = Math.min(1, time / 90);          // 0 → 1 за полторы минуты
    const sp = 36 * speed / START_SPEED;         // шаг монет в дуге растёт со скоростью
    let len = 0;

    const type = pick([
      ['coins', 3], ['log', 3], ['rock', 3], ['pit', 2 + 2 * lvl],
      ['stump', 1 + 2 * lvl], ['high', 1.5], ['combo', 3 * lvl],
    ]);

    switch (type) {
      case 'coins': {
        const n = 5 + (Math.random() * 3 | 0);
        for (let i = 0; i < n; i++) addCoin(x0 + i * 44, GROUND - 32);
        len = n * 44;
        break;
      }
      case 'log':
      case 'rock': {
        const o = addObstacle(type, x0);
        coinArc(x0 + o.w / 2, 5, sp, GROUND - 60, 100);
        len = o.w;
        break;
      }
      case 'stump': {
        const o = addObstacle('stump', x0);
        coinArc(x0 + o.w / 2, 5, sp * 1.1, GROUND - 120, 130); // верх — за двойным прыжком
        len = o.w;
        break;
      }
      case 'pit': {
        const w = Math.min(230, rand(100, 150) + lvl * 60);
        pits.push({ x: x0, w });
        coinArc(x0 + w / 2, 5, sp, GROUND - 60, 110);
        len = w;
        break;
      }
      case 'high': {
        const n = 4;
        for (let i = 0; i < n; i++) addCoin(x0 + i * 40, GROUND - 240);
        len = n * 40;
        break;
      }
      case 'combo': {
        const a = addObstacle(Math.random() < 0.5 ? 'log' : 'rock', x0);
        const gap = speed * 1.05;
        const b = addObstacle(Math.random() < 0.5 ? 'log' : 'rock', x0 + a.w + gap);
        for (let i = 0; i < 3; i++) addCoin(x0 + a.w + gap / 2 + (i - 1) * 40, GROUND - 32);
        len = a.w + gap + b.w;
        break;
      }
    }

    nextSpawn = len + speed * rand(0.75, 1.35) * (1 - 0.25 * lvl);
  }

  // ---------- Частицы ----------
  function spawnParticle(p) { particles.push(Object.assign({ g: 0, life: 0 }, p)); }
  function dust(x, y, n) {
    for (let i = 0; i < n; i++) {
      spawnParticle({ x: x + rand(-14, 14), y, vx: rand(-120, 40), vy: rand(-120, -30), max: rand(0.25, 0.45), size: rand(3, 6), color: '#c9b08a', g: 300 });
    }
  }
  function puff(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      spawnParticle({ x, y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, max: 0.3, size: 5, color: '#ffffff' });
    }
  }
  function sparkle(x, y) {
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, s = rand(80, 220);
      spawnParticle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, max: rand(0.3, 0.5), size: rand(2.5, 4.5), color: Math.random() < 0.5 ? '#ffe066' : '#fff6c2', g: 200 });
    }
  }
  function chips(x, y, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI, 0), s = rand(120, 320);
      spawnParticle({ x: x + rand(-10, 10), y: y + rand(-10, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s, max: rand(0.4, 0.7), size: rand(3, 7), color: Math.random() < 0.5 ? '#d9a467' : '#7a4a24', g: 900 });
    }
  }
  function popup(x, y, str, color = '#ffe066', size = 20) { popups.push({ x, y, t: 0, str, color, size }); }

  function updateParticles(dt) {
    for (const p of particles) {
      p.life += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    particles = particles.filter((p) => p.life < p.max);
    for (const p of popups) p.t += dt;
    popups = popups.filter((p) => p.t < 0.9);
  }

  // ---------- Смерть и брёвнышко ----------
  // Брёвнышко спасает: при ударе бобёр сгрызает препятствие, в яме — выпрыгивает
  function trySaveWithLog(type, obstacle) {
    if (save.inv.log <= 0) return false;
    save.inv.log--;
    run.logsUsed++;
    writeSave();
    const b = beaver;
    b.inv = 1.0;
    if (type === 'hit') {
      obstacles = obstacles.filter((o) => o !== obstacle);
      chips(obstacle.x + obstacle.w / 2, GROUND - obstacle.h / 2);
    } else {
      b.y = GROUND - 1; b.vy = -1050; b.onGround = false; b.jumps = 1; b.coyote = 0;
      chips(BX, GROUND, 12);
    }
    sfx.chomp();
    popup(BX, b.y - 70, 'Хрум! Брёвнышко спасло', '#ffcf8a', 20);
    return true;
  }

  function die(type, obstacle) {
    if (trySaveWithLog(type, obstacle)) return;
    state = 'dying';
    beaver.dieType = type;
    if (type === 'hit') {
      beaver.vy = -650; shake = 0.3;
      sfx.hit();
    } else {
      speed = 0;
      sfx.fall();
    }
  }

  function finish() {
    state = 'over';
    overAt = performance.now();
    const m = Math.floor(dist / PX_PER_METER);
    save.coins += runCoins;
    if (m > save.best) { save.best = m; newBest = true; }
    writeSave();
  }

  function rectsHit(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // Под бобром нет ям и препятствий — можно безопасно снять ходули
  function safeToLand() {
    return !pits.some((p) => p.x < BX + 60 && p.x + p.w > BX - 60) &&
      !obstacles.some((o) => o.x < BX + 70 && o.x + o.w > BX - 70);
  }

  // ---------- Обновление ----------
  function update(dt) {
    clock += dt;
    shake = Math.max(0, shake - dt);
    updateParticles(dt);

    if (state === 'menu' || state === 'shop') {
      bgX += 40 * dt; groundX += 140 * dt; beaver.runT += dt * 9;
      return;
    }
    if (state === 'over' || state === 'paused') return;

    const b = beaver;
    if (state === 'play') {
      time += dt;
      speed = Math.min(MAX_SPEED, START_SPEED + time * SPEED_GAIN);
      dist += speed * dt;
    } else if (state === 'dying' && b.dieType === 'hit') {
      speed = Math.max(0, speed - speed * 3 * dt);
    }

    // мир едет влево
    const dx = speed * dt;
    bgX += dx * 0.3; groundX += dx;
    for (const o of obstacles) o.x -= dx;
    for (const p of pits) p.x -= dx;
    for (const c of coins) c.x -= dx;
    for (const p of popups) p.x -= dx * 0.5;
    obstacles = obstacles.filter((o) => o.x + o.w > -60);
    pits = pits.filter((p) => p.x + p.w > -60);
    coins = coins.filter((c) => c.x > -40 && !c.gone);

    if (state === 'play') {
      nextSpawn -= dx;
      if (nextSpawn <= 0) spawnChunk();
    }

    // физика бобра
    const prevY = b.y;
    b.vy += GRAVITY * dt;
    b.y += b.vy * dt;

    if (state === 'dying') {
      if (b.dieType === 'hit') b.rot += dt * 9;
      if (b.y > H + 100) finish();
      return;
    }

    // ходули: таймер и снятие
    if (run.stilts) {
      run.stiltT -= dt;
      if (run.stiltT <= 0 && b.onGround && safeToLand()) {
        run.stilts = false;
        b.onGround = false;
        b.inv = Math.max(b.inv, 0.8);
        chips(BX, GROUND - STILT_H / 2, 14);
        sfx.crack();
        popup(BX, b.y - 70, 'Ходули сломались!', '#ffcf8a', 20);
      }
    }

    const floor = floorY();
    const overPit = !run.stilts && pits.some((p) => BX > p.x + 8 && BX < p.x + p.w - 8);
    if (!overPit && b.vy >= 0 && b.y >= floor && prevY <= floor + 1) {
      if (!b.onGround) { b.squash = 0.3; dust(BX, GROUND, 5); }
      b.y = floor; b.vy = 0; b.onGround = true; b.jumps = 0;
      if (b.buffer > 0) { b.buffer = 0; doJump(); }
    } else {
      if (b.onGround) { b.onGround = false; b.coyote = 0.08; } // сошёл с края
      b.coyote = Math.max(0, b.coyote - dt);
      if (b.coyote === 0 && b.jumps === 0) b.jumps = 1;
    }

    b.buffer = Math.max(0, b.buffer - dt);
    b.inv = Math.max(0, b.inv - dt);
    b.runT += dt * speed / (run.stilts ? 80 : 40);
    if (b.spin > 0) b.spin = Math.max(0, b.spin - dt / 0.45);
    b.squash += (0 - b.squash) * Math.min(1, dt * 12);

    if (!run.stilts) {
      // упал в яму (или ударился о стенку ямы)
      if (b.y > GROUND + 30 || (!overPit && b.y > GROUND + 2 && !b.onGround)) {
        die('fall');
        if (state !== 'play') return;
      }
      // препятствия
      if (b.inv <= 0) {
        const hb = { x: BX - 19, y: b.y - 50, w: 38, h: 46 };
        for (const o of obstacles) {
          if (rectsHit(hb, { x: o.x + 5, y: GROUND - o.h + 5, w: o.w - 10, h: o.h - 5 })) {
            die('hit', o);
            if (state !== 'play') return;
            break;
          }
        }
      }
    }

    // монетки: на ходулях собираем весь столб от головы до земли
    const top = b.y - 62;
    const bottom = b.y + (run.stilts ? STILT_H : 0);
    const cy = b.y - 28;
    for (const c of coins) {
      if (c.gone) continue;
      if (run.magnet) {
        const ddx = BX - c.x, ddy = cy - c.y, d = Math.hypot(ddx, ddy);
        if (c.mag || d < MAGNET_R) {
          c.mag = true;
          const v = 900 * dt;
          if (d > 1) { c.x += ddx / d * Math.min(v, d); c.y += ddy / d * Math.min(v, d); }
        }
      }
      if (Math.abs(c.x - BX) < 30 && c.y > top - 10 && c.y < bottom + 10) {
        c.gone = true;
        const val = run.double ? 2 : 1;
        runCoins += val;
        sfx.coin();
        sparkle(c.x, c.y);
        popup(c.x, c.y, '+' + val);
      }
    }
  }

  // ---------- Рисование: примитивы ----------
  function ell(x, y, rx, ry, fill, stroke = true, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) ctx.stroke();
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function text(str, x, y, size, color = '#fff', align = 'center', outline = '#2a160a') {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size / 6);
    ctx.strokeStyle = outline;
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  // толстая палка с обводкой
  function stick(x1, y1, x2, y2, w, color) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 4;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // ---------- Фон и земля ----------
  function drawBackground() {
    ctx.fillStyle = '#10201a';
    ctx.fillRect(0, 0, W, H);
    if (bgReady) {
      const tw = Math.round(bg.width * (H / bg.height));
      const off = bgX % (tw * 2);
      ctx.imageSmoothingEnabled = false;
      for (let i = 0, x = -off; x < W; i++, x += tw) {
        const xi = Math.floor(x);
        if (i % 2 === 0) {
          ctx.drawImage(bg, xi, 0, tw + 1, H);
        } else { // зеркалим каждый второй тайл, чтобы шов был незаметен
          ctx.save();
          ctx.translate(xi + tw + 1, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(bg, 0, 0, tw + 1, H);
          ctx.restore();
        }
      }
      ctx.imageSmoothingEnabled = true;
    }
    // затемнение, чтобы фон ушёл назад, а бобёр и монетки читались
    ctx.fillStyle = 'rgba(6, 16, 12, 0.38)';
    ctx.fillRect(0, 0, W, H);
  }

  function groundSegment(x1, x2) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x1, GROUND - 8, x2 - x1, H - GROUND + 8);
    ctx.clip();
    ctx.fillStyle = '#3a2617';
    ctx.fillRect(x1, GROUND, x2 - x1, H - GROUND);
    const off = groundX % 64;
    for (let gx = -off; gx < W + 64; gx += 64) {
      ctx.fillStyle = '#2b1b0f';
      ctx.fillRect(gx + 6, GROUND + 30, 14, 8);
      ctx.fillRect(gx + 38, GROUND + 52, 10, 8);
      ctx.fillRect(gx + 20, GROUND + 70, 16, 6);
      ctx.fillStyle = '#4b321e';
      ctx.fillRect(gx + 44, GROUND + 26, 8, 6);
      ctx.fillRect(gx + 12, GROUND + 50, 6, 6);
    }
    ctx.fillStyle = '#3f8a24';
    ctx.fillRect(x1, GROUND - 4, x2 - x1, 18);
    ctx.fillStyle = '#7cc63b';
    ctx.fillRect(x1, GROUND - 4, x2 - x1, 6);
    for (let gx = -off; gx < W + 64; gx += 32) {
      ctx.fillStyle = '#3f8a24';
      ctx.fillRect(gx + 4, GROUND + 14, 8, 6);
      ctx.fillRect(gx + 20, GROUND + 14, 4, 10);
      ctx.fillStyle = '#9be05a';
      ctx.fillRect(gx + 10, GROUND - 8, 4, 4);
    }
    ctx.restore();
  }

  function drawGround() {
    const holes = pits.filter((p) => p.x < W && p.x + p.w > 0).sort((a, b) => a.x - b.x);
    for (const p of holes) {
      const g = ctx.createLinearGradient(0, GROUND, 0, H);
      g.addColorStop(0, '#120c07');
      g.addColorStop(1, '#000');
      ctx.fillStyle = g;
      ctx.fillRect(p.x, GROUND, p.w, H - GROUND);
    }
    let x = 0;
    for (const p of holes) {
      if (p.x > x) groundSegment(x, p.x);
      x = Math.max(x, p.x + p.w);
    }
    if (x < W) groundSegment(x, W);
  }

  // ---------- Препятствия ----------
  function drawLog(x, y, w, h) {
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;
    rrect(x, y, w, h, h / 2);
    ctx.fillStyle = '#7a4a24'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#5a341a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + h * 0.3); ctx.lineTo(x + w - 14, y + h * 0.3);
    ctx.moveTo(x + 26, y + h * 0.65); ctx.lineTo(x + w - 20, y + h * 0.65);
    ctx.stroke();
    ctx.strokeStyle = OUT; ctx.lineWidth = 3;
    ell(x + 12, y + h / 2, 11, h / 2 - 1, '#d9a467');
    ctx.strokeStyle = '#a8743c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x + 12, y + h / 2, 6, h / 4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 12, y + h / 2, 2, h / 10, 0, 0, Math.PI * 2); ctx.stroke();
  }

  function drawRock(o) {
    const x = o.x, y = GROUND - o.h, w = o.w, h = o.h;
    ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + 3, y + h * 0.45);
    ctx.lineTo(x + w * 0.3, y);
    ctx.lineTo(x + w * 0.75, y + h * 0.08);
    ctx.lineTo(x + w, y + h * 0.55);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fillStyle = '#7d8590'; ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 8, y + h * 0.48);
    ctx.lineTo(x + w * 0.32, y + 7);
    ctx.lineTo(x + w * 0.5, y + h * 0.35);
    ctx.lineTo(x + w * 0.2, y + h * 0.6);
    ctx.closePath();
    ctx.fillStyle = '#a7afba'; ctx.fill();
    ell(x + w * 0.55, y + 6, 12, 5, '#5e9e2c', false);
  }

  function drawStump(o) {
    const x = o.x, y = GROUND - o.h, w = o.w, h = o.h;
    ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 6, GROUND); ctx.lineTo(x + 6, GROUND - 22); ctx.lineTo(x + 16, GROUND);
    ctx.moveTo(x + w + 6, GROUND); ctx.lineTo(x + w - 6, GROUND - 22); ctx.lineTo(x + w - 16, GROUND);
    ctx.fillStyle = '#6e4220'; ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.rect(x + 4, y + 8, w - 8, h - 8);
    ctx.fillStyle = '#6e4220'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#51301a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 22); ctx.lineTo(x + 16, y + h - 8);
    ctx.moveTo(x + 30, y + 30); ctx.lineTo(x + 30, y + h - 14);
    ctx.moveTo(x + 42, y + 18); ctx.lineTo(x + 42, y + h - 4);
    ctx.stroke();
    ctx.strokeStyle = OUT; ctx.lineWidth = 3;
    ell(x + w / 2, y + 8, w / 2 - 4, 9, '#d9a467');
    ctx.strokeStyle = '#a8743c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + 8, w / 4, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  }

  function drawObstacles() {
    for (const o of obstacles) {
      if (o.x > W + 40) continue;
      if (o.type === 'log') drawLog(o.x, GROUND - o.h, o.w, o.h);
      else if (o.type === 'rock') drawRock(o);
      else drawStump(o);
    }
  }

  // ---------- Монетки ----------
  function drawCoinShape(x, y, r, sx) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Math.max(0.15, sx), 1);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#8a5a00';
    ell(0, 0, r, r, '#f5b915');
    ell(0, 0, r * 0.62, r * 0.62, '#ffd84a', false);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(-r * 0.45, -r * 0.55, r * 0.22, r * 0.5);
    ctx.restore();
  }
  function drawCoins() {
    for (const c of coins) {
      if (c.x > W + 30) continue;
      const sx = Math.abs(Math.cos(clock * 4 + c.phase));
      drawCoinShape(c.x, c.y + Math.sin(clock * 3 + c.phase) * 2, 12, sx);
    }
  }

  // ---------- Шапки и очки (в координатах бобра: ноги в 0,0, смотрит вправо) ----------
  function domePath() {
    ctx.beginPath();
    ctx.moveTo(-17, -50);
    ctx.bezierCurveTo(-17, -73, 21, -73, 21, -50);
    ctx.closePath();
  }

  function drawHat(id, air) {
    ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    if (id === 'cap') {
      domePath(); ctx.fillStyle = '#f0a531'; ctx.fill(); ctx.stroke();
      ell(25, -51, 13, 4, '#d98a1e', true, 0.1);
      ell(2, -67, 3, 2, '#d98a1e');
    } else if (id === 'viking') {
      // рога
      ctx.beginPath();
      ctx.moveTo(-14, -57); ctx.quadraticCurveTo(-34, -58, -31, -82); ctx.quadraticCurveTo(-25, -65, -10, -63);
      ctx.closePath(); ctx.fillStyle = '#f4ecd8'; ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18, -58); ctx.quadraticCurveTo(38, -60, 35, -84); ctx.quadraticCurveTo(29, -67, 14, -64);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      domePath(); ctx.fillStyle = '#c3c8cf'; ctx.fill(); ctx.stroke();
      rrect(-19, -55, 42, 8, 3); ctx.fillStyle = '#d4a52c'; ctx.fill(); ctx.stroke();
      for (const rx of [-11, 2, 15]) ell(rx, -51, 1.6, 1.6, '#8a6a12', false);
    } else if (id === 'crown') {
      ctx.beginPath();
      ctx.moveTo(-12, -55); ctx.lineTo(-15, -76); ctx.lineTo(-6, -65); ctx.lineTo(3, -80);
      ctx.lineTo(11, -65); ctx.lineTo(20, -76); ctx.lineTo(17, -55);
      ctx.closePath(); ctx.fillStyle = '#ffcf33'; ctx.fill(); ctx.stroke();
      ell(3, -61, 3, 3, '#e8344a', false);
      ell(-8, -60, 2, 2, '#3b82f6', false);
      ell(13, -60, 2, 2, '#3b82f6', false);
    } else if (id === 'propeller') {
      ctx.save();
      domePath(); ctx.clip();
      ctx.fillStyle = '#e8344a'; ctx.fillRect(-20, -76, 14, 30);
      ctx.fillStyle = '#ffd33d'; ctx.fillRect(-6, -76, 13, 30);
      ctx.fillStyle = '#3b82f6'; ctx.fillRect(7, -76, 16, 30);
      ctx.restore();
      domePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -67); ctx.lineTo(2, -77); ctx.stroke();
      const a = clock * (air ? 34 : 9);
      ctx.save();
      ctx.translate(2, -78);
      ctx.scale(Math.cos(a), 1);
      ctx.lineWidth = 2;
      ell(-10, 0, 10, 3.2, '#e8344a');
      ell(10, 0, 10, 3.2, '#3b82f6');
      ctx.restore();
      ctx.lineWidth = 2;
      ell(2, -78, 2.6, 2.6, '#ffd33d');
    }
  }

  function drawGlasses(id) {
    ctx.lineJoin = 'round';
    if (id === 'sunglasses') {
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, -46); ctx.lineTo(13, -46); ctx.moveTo(0, -46); ctx.lineTo(-9, -48); ctx.stroke();
      ctx.fillStyle = '#141414';
      rrect(-1, -50, 11, 8, 3); ctx.fill();
      rrect(12, -50, 11, 8, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(1, -49, 3, 2); ctx.fillRect(14, -49, 3, 2);
    } else if (id === 'pinkglasses') {
      ctx.strokeStyle = '#c21d8f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(11.5, -45); ctx.lineTo(12.5, -45); ctx.moveTo(-0.5, -45); ctx.lineTo(-9, -48); ctx.stroke();
      ell(5.5, -45, 6, 6, 'rgba(255,79,216,0.55)');
      ell(18.5, -45, 6, 6, 'rgba(255,79,216,0.55)');
    }
  }

  // ---------- Бобёр ----------
  // pose: { ph, air, dead, spin, rot, squash, hat, glasses }
  function drawBeaverBody(p) {
    const ph = p.ph, air = p.air;
    ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';

    // хвост
    ctx.save();
    ctx.translate(-20, -12);
    ctx.rotate(-0.45 + (air ? -0.35 : Math.sin(ph * 2) * 0.12));
    ell(-15, 0, 18, 8, '#5b3a1e');
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = -2; k <= 2; k++) { ctx.moveTo(-15 + k * 6 - 3, -5); ctx.lineTo(-15 + k * 6 + 3, 5); }
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;

    const f1 = air ? -5 : Math.sin(ph) * 8;
    const f2 = air ? 7 : -Math.sin(ph) * 8;
    ell(-6 + f2, -2, 9, 5, '#6b3d1c');

    // уши
    ell(-12, -53, 7, 7, '#8f5427');
    ell(10, -56, 7, 7, '#8f5427');
    ell(-12, -53, 3.5, 3.5, '#e8a08a', false);
    ell(10, -56, 3.5, 3.5, '#e8a08a', false);

    // тело
    ell(0, -30, 25, 28, '#a8642f');
    ell(7, -23, 15, 17, '#f2cfa0', false);

    // морда
    ell(15, -34, 10, 7, '#f2cfa0');
    ell(21, -38, 3.6, 2.7, '#3a1f0e', false);
    if (p.dead) {
      ctx.strokeStyle = '#1a0d05'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (const ex of [6, 17]) {
        ctx.moveTo(ex - 3, -48); ctx.lineTo(ex + 3, -42);
        ctx.moveTo(ex + 3, -48); ctx.lineTo(ex - 3, -42);
      }
      ctx.stroke();
      ctx.strokeStyle = OUT; ctx.lineWidth = 3;
    } else {
      ell(6, -45, 3.6, 4.2, '#1a0d05', false);
      ell(17, -45, 3.6, 4.2, '#1a0d05', false);
      ell(7.2, -46.5, 1.3, 1.3, '#fff', false);
      ell(18.2, -46.5, 1.3, 1.3, '#fff', false);
    }
    // зубы
    ctx.lineWidth = 2;
    rrect(12, -31, 8, 7, 1.5);
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, -31); ctx.lineTo(16, -24); ctx.stroke();
    ctx.lineWidth = 3;
    ell(25, -33, 3.5, 2.5, 'rgba(255,110,110,0.45)', false);

    if (p.glasses && !p.dead) drawGlasses(p.glasses);
    if (p.hat) drawHat(p.hat, air);

    // лапка и передняя нога
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;
    ell(13 + (air ? 3 : Math.sin(ph) * 4), -18 + (air ? -6 : 0), 5, 7, '#9a5a28');
    ell(6 + f1, -2, 10, 5, '#8a4f22');
  }

  function drawBeaverAt(x, y, p) {
    ctx.save();
    ctx.translate(x, y);
    if (p.spin > 0) { ctx.translate(0, -30); ctx.rotate((1 - p.spin) * Math.PI * 2); ctx.translate(0, 30); }
    if (p.rot) { ctx.translate(0, -30); ctx.rotate(p.rot); ctx.translate(0, 30); }
    ctx.scale(1 + p.squash * 0.5, 1 - p.squash * 0.5);
    drawBeaverBody(p);
    ctx.restore();
  }

  function drawStilts(x, y, ph, air) {
    const s = air ? 0 : Math.sin(ph) * 16;
    const bottom = y + STILT_H;
    stick(x + 9, y - 6, x + 9 - s, bottom, 5, '#8a5a2e');      // дальняя
    stick(x - 7, y - 6, x - 7 + s, bottom, 5, '#c08a4e');      // ближняя
    stick(x - 16, y + 2, x + 18, y + 2, 4, '#c08a4e');         // подножки
  }

  function drawPlayer() {
    const b = beaver;
    const dead = state === 'dying';
    const air = !b.onGround && state !== 'menu' && state !== 'shop';
    const bob = air || run.stilts ? 0 : -Math.abs(Math.sin(b.runT)) * 3;
    if (b.inv > 0 && Math.floor(clock * 16) % 2 === 0) return; // мигание после спасения
    if (run.stilts && !dead) drawStilts(BX, b.y, b.runT, air);
    drawBeaverAt(BX, b.y + bob, {
      ph: run.stilts ? 0 : b.runT, air: air || run.stilts, dead,
      spin: b.spin, rot: dead && b.dieType === 'hit' ? b.rot : 0, squash: b.squash,
      hat: save.hat, glasses: save.glasses,
    });
  }

  function drawShadow() {
    const b = beaver;
    if (state === 'dying' || state === 'over' || state === 'shop') return;
    if (!run.stilts && pits.some((p) => BX > p.x && BX < p.x + p.w)) return;
    const k = Math.max(0.3, 1 - (floorY() - b.y) / 300);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(BX, GROUND + 2, 24 * k, 5 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------- Иконки бонусов (центр в 0,0, примерно 64×64) ----------
  const ICONS = {
    stilts() {
      stick(-12, -26, -16, 28, 6, '#c08a4e');
      stick(12, -26, 16, 28, 6, '#8a5a2e');
      stick(-24, -8, -12, -8, 5, '#c08a4e');
      stick(12, -8, 24, -8, 5, '#8a5a2e');
    },
    log() { drawLog(-28, -15, 56, 30); },
    magnet() {
      ctx.lineCap = 'butt';
      ctx.strokeStyle = OUT; ctx.lineWidth = 17;
      ctx.beginPath(); ctx.moveTo(-15, -22); ctx.lineTo(-15, 2); ctx.arc(0, 2, 15, Math.PI, 0, true); ctx.lineTo(15, -22); ctx.stroke();
      ctx.strokeStyle = '#e8344a'; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(-15, -14); ctx.lineTo(-15, 2); ctx.arc(0, 2, 15, Math.PI, 0, true); ctx.lineTo(15, -14); ctx.stroke();
      ctx.fillStyle = '#d7dde5';
      ctx.fillRect(-20.5, -25, 11, 10); ctx.fillRect(9.5, -25, 11, 10);
    },
    double() {
      drawCoinShape(-6, -2, 20, 1);
      text('x2', 14, 16, 22, '#fff');
    },
  };

  function drawIcon(id, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ICONS[id]();
    ctx.restore();
  }

  // ---------- Частицы и HUD ----------
  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / 0.9);
      text(p.str, p.x, p.y - 20 - p.t * 60, p.size, p.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawMuteButton() {
    const { x, y, w, h } = MUTE_BTN;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rrect(x, y, w, h, 10); ctx.fill();
    ctx.save();
    ctx.translate(x + 9, y + h / 2);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(5, -4); ctx.lineTo(11, -10); ctx.lineTo(11, 10); ctx.lineTo(5, 4); ctx.lineTo(0, 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath();
    if (muted) {
      ctx.moveTo(15, -5); ctx.lineTo(23, 5); ctx.moveTo(23, -5); ctx.lineTo(15, 5);
    } else {
      ctx.arc(12, 0, 6, -0.9, 0.9);
      ctx.moveTo(12 + 11 * Math.cos(-0.9), 11 * Math.sin(-0.9));
      ctx.arc(12, 0, 11, -0.9, 0.9);
    }
    ctx.stroke();
    ctx.restore();
    ctx.lineCap = 'butt';
  }

  // плашка активного бонуса под счётчиком монет
  function chip(x, y, icon, label, progress) {
    const w = 46 + label.length * 10;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rrect(x, y, w, 34, 12); ctx.fill();
    if (progress !== undefined) {
      ctx.fillStyle = progress < 0.15 && Math.floor(clock * 6) % 2 ? '#e8344a' : '#7cc63b';
      rrect(x + 4, y + 28, (w - 8) * Math.max(0, progress), 3, 2); ctx.fill();
    }
    drawIcon(icon, x + 18, y + 16, 0.36);
    text(label, x + 36, y + 17, 17, '#fff', 'left');
    return w + 8;
  }

  function drawHUD() {
    if (state === 'play' || state === 'dying' || state === 'paused') {
      drawCoinShape(32, 32, 14, 1);
      text(String(runCoins), 56, 33, 30, '#ffe066', 'left');
      text(`${Math.floor(dist / PX_PER_METER)} м`, W / 2, 33, 30);
      text(`Рекорд ${save.best} м`, W - 62, 31, 20, '#cfe8c0', 'right');
      let cx = 16;
      const cy = 56;
      if (run.stilts) cx += chip(cx, cy, 'stilts', `${Math.max(0, Math.ceil(run.stiltT))} с`, run.stiltT / STILT_TIME);
      if (run.magnet) cx += chip(cx, cy, 'magnet', 'магнит');
      if (run.double) cx += chip(cx, cy, 'double', 'x2');
      if (save.inv.log > 0) cx += chip(cx, cy, 'log', `×${save.inv.log}`);
    } else if (state !== 'shop') {
      drawCoinShape(32, 32, 14, 1);
      text(`Копилка: ${save.coins}`, 56, 33, 24, '#ffe066', 'left');
    }
    if (state !== 'shop') drawMuteButton();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(20, 12, 6, 0.78)';
    rrect(x, y, w, h, 22); ctx.fill();
    ctx.strokeStyle = '#f5b915'; ctx.lineWidth = 3;
    rrect(x, y, w, h, 22); ctx.stroke();
  }

  // что из бонусов включится в следующем забеге
  function nextRunBoosts() {
    const parts = [];
    if (save.inv.stilts > 0) parts.push(`ходули (ещё ${save.inv.stilts})`);
    if (save.inv.magnet > 0) parts.push('магнит');
    if (save.inv.double > 0) parts.push('x2');
    if (save.inv.log > 0) parts.push(`брёвнышки ×${save.inv.log}`);
    return parts.length ? 'В забеге: ' + parts.join(', ') : '';
  }

  function drawOverlay() {
    const blink = Math.sin(clock * 5) > -0.3;
    if (state === 'menu') {
      text('Бобёр в джунглях', W / 2, 120, 64, '#ffd84a');
      text('Беги, собирай монетки, перепрыгивай препятствия', W / 2, 180, 22, '#fff');
      text('Тап / клик / пробел — прыжок • ещё раз в воздухе — двойной', W / 2, 212, 18, '#cfe8c0');
      if (save.best > 0) text(`Рекорд: ${save.best} м`, W / 2, 252, 20, '#cfe8c0');
      const nb = nextRunBoosts();
      if (nb) text(nb, W / 2, 376, 18, '#ffcf8a');
    } else if (state === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, W, H);
      text('Пауза', W / 2, 220, 56, '#ffd84a');
      if (blink) text('Тапни, чтобы продолжить', W / 2, 290, 28);
    } else if (state === 'over') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
      panel(W / 2 - 230, 80, 460, 360);
      text('Забег окончен', W / 2, 128, 44, '#ffd84a');
      const m = Math.floor(dist / PX_PER_METER);
      drawCoinShape(W / 2 - 150, 192, 14, 1);
      text(`+${runCoins}`, W / 2 - 128, 193, 34, '#ffe066', 'left');
      text(`${m} м`, W / 2 + 150, 193, 34, '#fff', 'right');
      text(newBest ? 'Новый рекорд!' : `Рекорд: ${save.best} м`, W / 2, 242, 24, newBest ? '#7cff6b' : '#cfe8c0');
      text(`В копилке: ${save.coins}`, W / 2, 280, 24, '#ffe066');
      const nb = nextRunBoosts();
      if (nb) text(nb, W / 2, 312, 16, '#ffcf8a');
      if (overReady()) text('пробел — ещё раз • S — магазин', W / 2, 412, 15, '#9fb592');
    }
  }

  // ---------- Интерфейс: кнопки и магазин ----------
  const el = {
    menuButtons: document.getElementById('menuButtons'),
    overButtons: document.getElementById('overButtons'),
    shop: document.getElementById('shop'),
    balance: document.getElementById('balance'),
    gridBoost: document.getElementById('gridBoost'),
    gridWear: document.getElementById('gridWear'),
    preview: document.getElementById('preview'),
  };

  ui.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    btn.blur();
    initAudio();
    const act = btn.dataset.act;
    if (act === 'play') startRun();
    else if (act === 'shop') openShop();
    else if (act === 'closeShop') closeShop();
    else if (act === 'buy') buy(btn.dataset.id);
    else if (act === 'wear') toggleWear(btn.dataset.id);
  });

  function openShop() {
    shopReturn = state === 'over' ? 'over' : 'menu';
    state = 'shop';
    renderShop();
  }
  function closeShop() {
    state = shopReturn;
    if (state === 'over') overAt = performance.now() - 1000;
  }

  // рисуем иконку в маленький canvas карточки
  function paintCanvas(cv, fn) {
    const prev = ctx;
    ctx = cv.getContext('2d');
    const k = cv.width / 72;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, 72, 72);
    fn();
    ctx = prev;
  }

  function wearPose(item) {
    return {
      ph: 0, air: false, dead: false, spin: 0, rot: 0, squash: 0,
      hat: item.kind === 'hat' ? item.id : null,
      glasses: item.kind === 'glasses' ? item.id : null,
    };
  }

  function paintItemIcon(cv, item) {
    paintCanvas(cv, () => {
      if (item.kind === 'boost') {
        drawIcon(item.id, 36, 36, 0.95);
      } else {
        ctx.save();
        ctx.translate(36, item.kind === 'hat' ? 70 : 76);
        const s = item.kind === 'hat' ? 0.78 : 1.15;
        ctx.scale(s, s);
        ctx.translate(-3, 0);
        drawBeaverBody(wearPose(item));
        ctx.restore();
      }
    });
  }

  function paintPreview() {
    paintCanvas(el.preview, () => {
      ctx.save();
      ctx.translate(38, 68);
      ctx.scale(0.72, 0.72);
      drawBeaverBody({ ph: clock * 6, air: false, dead: false, spin: 0, rot: 0, squash: 0, hat: save.hat, glasses: save.glasses });
      ctx.restore();
    });
  }

  function coinLabel(n) { return `<span class="coin"></span>${n}`; }

  function renderShop() {
    el.balance.textContent = save.coins;
    el.gridBoost.innerHTML = '';
    el.gridWear.innerHTML = '';
    for (const it of SHOP) {
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.id = it.id;
      const cv = document.createElement('canvas');
      cv.width = 144; cv.height = 144;
      card.appendChild(cv);
      const owned = !!save.owned[it.id];
      const equipped = save.hat === it.id || save.glasses === it.id;
      if (equipped) card.classList.add('equipped');

      let have = '';
      let btn;
      if (it.kind === 'boost') {
        const n = save.inv[it.id];
        if (n > 0) have = it.id === 'stilts' ? `Осталось забегов: ${n}` : `Есть: ${n}`;
        btn = `<button class="btn primary" data-act="buy" data-id="${it.id}" ${save.coins < it.price ? 'disabled' : ''}>${coinLabel(it.price)}</button>`;
      } else if (!owned) {
        btn = `<button class="btn primary" data-act="buy" data-id="${it.id}" ${save.coins < it.price ? 'disabled' : ''}>${coinLabel(it.price)}</button>`;
      } else {
        have = equipped ? 'Надето' : 'Куплено';
        btn = `<button class="btn ${equipped ? '' : 'green'}" data-act="wear" data-id="${it.id}">${equipped ? 'Снять' : 'Надеть'}</button>`;
      }
      card.insertAdjacentHTML('beforeend',
        `<div class="name">${it.name}</div><div class="desc">${it.desc}</div><div class="have">${have}</div>${btn}`);
      (it.kind === 'boost' ? el.gridBoost : el.gridWear).appendChild(card);
      paintItemIcon(cv, it);
    }
    paintPreview();
  }

  function flashCard(id) {
    const card = document.querySelector(`.card[data-id="${id}"]`);
    if (card) { card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash'); }
  }

  function buy(id) {
    const it = SHOP.find((i) => i.id === id);
    if (!it || save.coins < it.price) { sfx.nope(); return; }
    if (it.kind !== 'boost' && save.owned[id]) return;
    save.coins -= it.price;
    if (it.kind === 'boost') {
      save.inv[id] += it.give;
    } else {
      save.owned[id] = true;
      save[it.kind] = id; // сразу надеваем
    }
    writeSave();
    sfx.buy();
    renderShop();
    flashCard(id);
  }

  function toggleWear(id) {
    const it = SHOP.find((i) => i.id === id);
    if (!it || !save.owned[id]) return;
    save[it.kind] = save[it.kind] === id ? null : id;
    writeSave();
    renderShop();
  }

  let uiKey = '';
  function syncUI() {
    const key = `${state}|${state === 'over' && overReady()}`;
    if (key === uiKey) return;
    uiKey = key;
    el.menuButtons.classList.toggle('hidden', state !== 'menu');
    el.overButtons.classList.toggle('hidden', !(state === 'over' && overReady()));
    el.shop.classList.toggle('hidden', state !== 'shop');
  }

  // ---------- Главный цикл ----------
  function render() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-6, 6) * shake / 0.3, rand(-6, 6) * shake / 0.3);
    drawBackground();
    drawGround();
    drawObstacles();
    drawCoins();
    drawShadow();
    if (state !== 'over' && state !== 'shop') drawPlayer();
    drawParticles();
    ctx.restore();
    if (state === 'shop') { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H); }
    drawHUD();
    drawOverlay();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    syncUI();
    if (state === 'shop' && save.hat === 'propeller') paintPreview();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Отладка из консоли: JB.addCoins(500)
  window.JB = {
    addCoins(n) { save.coins += n; writeSave(); if (state === 'shop') renderShop(); return save.coins; },
  };
})();
