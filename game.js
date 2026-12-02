// Бобёр в джунглях — этап 1: one-tap раннер.
// Тап / клик / пробел — прыжок, ещё раз в воздухе — двойной прыжок.
(() => {
  'use strict';

  // ---------- Константы ----------
  const W = 960, H = 540;          // логическое разрешение
  const GROUND = 460;              // линия земли
  const BX = 190;                  // позиция бобра по X
  const GRAVITY = 2600;
  const JUMP_V = 900;
  const JUMP2_V = 820;
  const START_SPEED = 380;
  const MAX_SPEED = 760;
  const SPEED_GAIN = 7;            // px/s за секунду
  const PX_PER_METER = 50;
  const SAVE_KEY = 'jungleBeaver.save.v1';
  const MUTE_KEY = 'jungleBeaver.muted';
  const FONT = '"Trebuchet MS", "Arial Rounded MT Bold", system-ui, sans-serif';
  const OUT = '#3b2010';           // цвет обводки
  const MUTE_BTN = { x: W - 48, y: 12, w: 36, h: 36 };

  // ---------- Canvas ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let scale = 1;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    scale = Math.min(innerWidth / W, innerHeight / H);
    canvas.style.width = W * scale + 'px';
    canvas.style.height = H * scale + 'px';
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }
  addEventListener('resize', resize);
  resize();

  const bg = new Image();
  let bgReady = false;
  bg.onload = () => { bgReady = true; };
  bg.src = 'game-scene.jpg';

  // ---------- Сохранение (копилка нужна для магазина на этапе 2) ----------
  function loadSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && typeof s.coins === 'number') return { coins: s.coins | 0, best: s.best | 0 };
    } catch (e) { /* пусто */ }
    return { coins: 0, best: 0 };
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
    hit() { tone(240, 0.4, 'sawtooth', 0.1, 50); },
    fall() { tone(700, 0.7, 'triangle', 0.12, 90); },
  };

  // ---------- Состояние ----------
  // menu | play | paused | dying | over
  let state = 'menu';
  let speed = 0, dist = 0, runCoins = 0, time = 0;
  let obstacles = [], pits = [], coins = [], particles = [], popups = [];
  let nextSpawn = 0, newBest = false, shake = 0, overAt = 0;
  let bgX = 0, groundX = 0, clock = 0;

  const beaver = {
    y: GROUND, vy: 0, onGround: true, jumps: 0, coyote: 0, buffer: 0,
    runT: 0, spin: 0, squash: 0, rot: 0, dieType: null,
  };

  function reset() {
    speed = START_SPEED; dist = 0; runCoins = 0; time = 0;
    obstacles = []; pits = []; coins = []; particles = []; popups = [];
    nextSpawn = 520;
    newBest = false; shake = 0;
    Object.assign(beaver, {
      y: GROUND, vy: 0, onGround: true, jumps: 0, coyote: 0, buffer: 0,
      spin: 0, squash: 0, rot: 0, dieType: null,
    });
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

  function press() {
    initAudio();
    switch (state) {
      case 'menu': reset(); state = 'play'; break;
      case 'paused': state = 'play'; break;
      case 'over':
        if (performance.now() - overAt > 600) { reset(); state = 'play'; }
        break;
      case 'play': doJump(); break;
    }
  }

  addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (inRect(toCanvas(e), MUTE_BTN)) { initAudio(); toggleMute(); return; }
    e.preventDefault();
    press();
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') { toggleMute(); return; }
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
    } else if (b.jumps < 2) {
      b.vy = -JUMP2_V; b.jumps = 2; b.spin = 1;
      sfx.jump2();
      puff(BX, b.y - 10);
    } else {
      b.buffer = 0.13; // нажал чуть раньше приземления — прыгнем сразу после
    }
  }

  // ---------- Генерация уровня ----------
  const rand = (a, b) => a + Math.random() * (b - a);

  function addCoin(x, y) { coins.push({ x, y, phase: Math.random() * 6.28, gone: false }); }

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
  function updateParticles(dt) {
    for (const p of particles) {
      p.life += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    particles = particles.filter((p) => p.life < p.max);
    for (const p of popups) p.t += dt;
    popups = popups.filter((p) => p.t < 0.7);
  }

  // ---------- Обновление ----------
  function die(type) {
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

  function update(dt) {
    clock += dt;
    shake = Math.max(0, shake - dt);
    updateParticles(dt);

    if (state === 'menu') {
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
    for (const p of popups) p.x -= dx;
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

    const overPit = pits.some((p) => BX > p.x + 8 && BX < p.x + p.w - 8);
    if (!overPit && b.vy >= 0 && b.y >= GROUND && prevY <= GROUND + 1) {
      if (!b.onGround) { b.squash = 0.3; dust(BX, GROUND, 5); }
      b.y = GROUND; b.vy = 0; b.onGround = true; b.jumps = 0;
      if (b.buffer > 0) { b.buffer = 0; doJump(); }
    } else {
      if (b.onGround) { b.onGround = false; b.coyote = 0.08; } // сошёл с края
      b.coyote = Math.max(0, b.coyote - dt);
      if (b.coyote === 0 && b.jumps === 0) b.jumps = 1;
    }

    b.buffer = Math.max(0, b.buffer - dt);
    b.runT += dt * speed / 40;
    if (b.spin > 0) b.spin = Math.max(0, b.spin - dt / 0.45);
    b.squash += (0 - b.squash) * Math.min(1, dt * 12);

    // упал в яму (или ударился о стенку ямы)
    if (b.y > GROUND + 30 || (!overPit && b.y > GROUND + 2 && !b.onGround)) {
      die('fall');
      return;
    }

    // препятствия
    const hb = { x: BX - 19, y: b.y - 50, w: 38, h: 46 };
    for (const o of obstacles) {
      if (rectsHit(hb, { x: o.x + 5, y: GROUND - o.h + 5, w: o.w - 10, h: o.h - 5 })) {
        die('hit');
        return;
      }
    }

    // монетки
    const cy = b.y - 28;
    for (const c of coins) {
      if (!c.gone && Math.abs(c.x - BX) < 30 && Math.abs(c.y - cy) < 38) {
        c.gone = true;
        runCoins++;
        sfx.coin();
        sparkle(c.x, c.y);
        popups.push({ x: c.x, y: c.y, t: 0 });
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
    // земля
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
    // трава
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
  function drawLog(o) {
    const x = o.x, y = GROUND - o.h, w = o.w, h = o.h;
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;
    rrect(x, y, w, h, h / 2);
    ctx.fillStyle = '#7a4a24'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#5a341a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 12); ctx.lineTo(x + w - 14, y + 12);
    ctx.moveTo(x + 26, y + 26); ctx.lineTo(x + w - 20, y + 26);
    ctx.stroke();
    // срез с кольцами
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
    // корни
    ctx.beginPath();
    ctx.moveTo(x - 6, GROUND); ctx.lineTo(x + 6, GROUND - 22); ctx.lineTo(x + 16, GROUND);
    ctx.moveTo(x + w + 6, GROUND); ctx.lineTo(x + w - 6, GROUND - 22); ctx.lineTo(x + w - 16, GROUND);
    ctx.fillStyle = '#6e4220'; ctx.fill(); ctx.stroke();
    // ствол
    ctx.beginPath();
    ctx.rect(x + 4, y + 8, w - 8, h - 8);
    ctx.fillStyle = '#6e4220'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#51301a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 22); ctx.lineTo(x + 16, y + h - 8);
    ctx.moveTo(x + 30, y + 30); ctx.lineTo(x + 30, y + h - 14);
    ctx.moveTo(x + 42, y + 18); ctx.lineTo(x + 42, y + h - 4);
    ctx.stroke();
    // срез
    ctx.strokeStyle = OUT; ctx.lineWidth = 3;
    ell(x + w / 2, y + 8, w / 2 - 4, 9, '#d9a467');
    ctx.strokeStyle = '#a8743c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + 8, w / 4, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  }

  function drawObstacles() {
    for (const o of obstacles) {
      if (o.x > W + 40) continue;
      if (o.type === 'log') drawLog(o);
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

  // ---------- Бобёр ----------
  function drawBeaver(x, y) {
    const b = beaver;
    const air = !b.onGround && state !== 'menu';
    const dead = state === 'dying' || state === 'over';
    const ph = b.runT;
    const bob = air ? 0 : -Math.abs(Math.sin(ph)) * 3;
    const sx = 1 + b.squash * 0.5, sy = 1 - b.squash * 0.5;

    ctx.save();
    ctx.translate(x, y + bob);
    if (b.spin > 0) {
      ctx.translate(0, -30); ctx.rotate((1 - b.spin) * Math.PI * 2); ctx.translate(0, 30);
    }
    if (dead && b.dieType === 'hit') {
      ctx.translate(0, -30); ctx.rotate(b.rot); ctx.translate(0, 30);
    }
    ctx.scale(sx, sy);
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

    // ноги
    const f1 = air ? -5 : Math.sin(ph) * 8;
    const f2 = air ? 7 : -Math.sin(ph) * 8;
    ell(-6 + f2, -2, 9, 5, '#6b3d1c');

    // уши (за телом)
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
    if (dead) {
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
    // щёчка
    ell(25, -33, 3.5, 2.5, 'rgba(255,110,110,0.45)', false);
    // лапка
    ell(13 + (air ? 3 : Math.sin(ph) * 4), -18 + (air ? -6 : 0), 5, 7, '#9a5a28');
    // передняя нога
    ell(6 + f1, -2, 10, 5, '#8a4f22');

    ctx.restore();
  }

  function drawShadow() {
    const b = beaver;
    if (state === 'dying' || state === 'over') return;
    if (pits.some((p) => BX > p.x && BX < p.x + p.w)) return;
    const k = Math.max(0.3, 1 - (GROUND - b.y) / 300);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(BX, GROUND + 2, 24 * k, 5 * k, 0, 0, Math.PI * 2);
    ctx.fill();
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
      ctx.globalAlpha = 1 - p.t / 0.7;
      text('+1', p.x, p.y - 20 - p.t * 60, 20, '#ffe066');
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
  }

  function drawHUD() {
    if (state === 'play' || state === 'dying' || state === 'paused') {
      drawCoinShape(32, 32, 14, 1);
      text(String(runCoins), 56, 33, 30, '#ffe066', 'left');
      text(`${Math.floor(dist / PX_PER_METER)} м`, W / 2, 33, 30);
      text(`Рекорд ${save.best} м`, W - 62, 31, 20, '#cfe8c0', 'right');
    } else {
      drawCoinShape(32, 32, 14, 1);
      text(`Копилка: ${save.coins}`, 56, 33, 24, '#ffe066', 'left');
    }
    drawMuteButton();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(20, 12, 6, 0.78)';
    rrect(x, y, w, h, 22); ctx.fill();
    ctx.strokeStyle = '#f5b915'; ctx.lineWidth = 3;
    rrect(x, y, w, h, 22); ctx.stroke();
  }

  function drawOverlay() {
    const blink = Math.sin(clock * 5) > -0.3;
    if (state === 'menu') {
      text('Бобёр в джунглях', W / 2, 130, 64, '#ffd84a');
      text('Беги, собирай монетки, перепрыгивай препятствия', W / 2, 192, 22, '#fff');
      text('Тап / клик / пробел — прыжок • ещё раз в воздухе — двойной', W / 2, 224, 18, '#cfe8c0');
      if (save.best > 0) text(`Рекорд: ${save.best} м`, W / 2, 262, 20, '#cfe8c0');
      if (blink) text('Тапни, чтобы начать', W / 2, 330, 34, '#fff');
    } else if (state === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, W, H);
      text('Пауза', W / 2, 220, 56, '#ffd84a');
      if (blink) text('Тапни, чтобы продолжить', W / 2, 290, 28);
    } else if (state === 'over') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
      panel(W / 2 - 220, 90, 440, 330);
      text('Забег окончен', W / 2, 140, 44, '#ffd84a');
      const m = Math.floor(dist / PX_PER_METER);
      drawCoinShape(W / 2 - 95, 205, 14, 1);
      text(`+${runCoins}`, W / 2 - 72, 206, 34, '#ffe066', 'left');
      text(`${m} м`, W / 2 + 95, 206, 34, '#fff', 'right');
      text(newBest ? 'Новый рекорд!' : `Рекорд: ${save.best} м`, W / 2, 260, 24, newBest ? '#7cff6b' : '#cfe8c0');
      text(`В копилке: ${save.coins}`, W / 2, 300, 24, '#ffe066');
      if (performance.now() - overAt > 600 && blink) text('Тапни, чтобы ещё раз', W / 2, 370, 28);
    }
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
    if (state !== 'over') drawBeaver(BX, beaver.y);
    drawParticles();
    ctx.restore();
    drawHUD();
    drawOverlay();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
