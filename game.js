// Jumping Beaver — one-tap раннер.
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
  const PAUSE_BTN = { x: W - 92, y: 12, w: 36, h: 36 };
  const TOUCH = matchMedia('(pointer: coarse)').matches;

  // Экран. В горизонтали экран = мир 960×540. На вертикальном телефоне экран 540×N:
  // мир показывается полосой (видно VIEW_W px мира, бобёр ближе к левому краю),
  // сверху тянется небо, снизу — земля.
  const VIEW_W = 680, CAM_X = 130;
  const BEAVER_SHIFT = 32;              // доп. сдвиг бобра вправо на телефоне, в пикселях экрана
  let SW = W, SH = H, portrait = false;
  let view = { k: 1, x: 0, y: 0 };      // мир → экран
  let VL = 0, VR = W, VT = 0, VB = H;   // видимая область мира

  // ---------- Каталог магазина ----------
  // boost — расходники (лежат в инвентаре), hat/glasses — покупаются навсегда и надеваются
  const ROCKET_TIME = 6;
  const SLED_TIME = 20;
  const WINTER_AT_M = 500;         // на этой дистанции лето сменяется зимой (для релиза поднимем)
  const CANDY_AT_M = 1000;         // а здесь зима сменяется Конфетной страной
  const WATER_AT_M = 1500;         // после Конфетной страны — подводный мир
  const WATER_G = 0.72;            // под водой гравитация слабее: прыжки плавные
  const FLIP_TIME = 25;            // ласты: сколько секунд есть лишний прыжок
  const DOLPHIN_TIME = 10;         // дельфин: сколько секунд катаешься
  const DOLPHIN_SPEED = 1.3;       // во сколько раз дельфин быстрее бобра
  const VENT_V = 950;              // с какой скоростью пузырьковый фонтан выталкивает вверх
  const GUM_TIME = 25;             // жвачка: сколько секунд низкая гравитация
  const GUM_G_UP = 0.85;           // жвачка: на подъёме гравитация чуть слабее — прыжок выше
  const GUM_G_DOWN = 0.5;          // а падает бобёр медленно, как на пузыре
  const CEIL_Y = 70;               // выше этого бобёр не улетает (чтобы не уходил за экран)
  const BEAR_TIME = 15;            // мармеладный мишка: сколько секунд автопилот
  const JELLY_V = 1250;            // скорость подброса на желейном батуте
  const ROCKET_SPEED = 1150;
  const ROCKET_Y = GROUND - 170;
  const SHOP = [
    { id: 'stilts', kind: 'boost', name: 'Ходули', price: 200, give: 3,
      desc: `На 3 забега: первые ${STILT_TIME} сек шагаешь над препятствиями и ямами и собираешь монетки повыше` },
    { id: 'log', kind: 'boost', name: 'Брёвнышко', price: 5, give: 1,
      desc: 'Запасная жизнь: бобёр сгрызает препятствие или выпрыгивает из ямы' },
    { id: 'rocket', kind: 'boost', name: 'Ракета', price: 80, give: 1,
      desc: `Старт верхом на ракете: ${ROCKET_TIME} сек летишь над всем на бешеной скорости` },
    { id: 'magnet', kind: 'boost', name: 'Магнит', price: 40, give: 1,
      desc: 'На 1 забег: монетки сами летят к бобру' },
    { id: 'double', kind: 'boost', name: 'Двойные монетки', price: 60, give: 1,
      desc: 'На 1 забег: каждая монетка считается за две' },
    { id: 'clover', kind: 'boost', name: 'Клевер', price: 50, give: 1,
      desc: 'На 1 забег: монеток на трассе примерно вдвое больше' },
    { id: 'propeller', kind: 'hat', name: 'Шапка с пропеллером', price: 250,
      desc: 'Третий прыжок в воздухе, пока шапка надета' },
    { id: 'cap', kind: 'hat', name: 'Кепка', price: 20, desc: 'Просто стильно' },
    { id: 'cowboy', kind: 'hat', name: 'Ковбойская шляпа', price: 90, desc: 'Йи-ха!' },
    { id: 'viking', kind: 'hat', name: 'Шлем викинга', price: 120, desc: 'Бобёр-завоеватель' },
    { id: 'tophat', kind: 'hat', name: 'Цилиндр', price: 150, desc: 'Бобёр-джентльмен' },
    { id: 'wizard', kind: 'hat', name: 'Шляпа волшебника', price: 180, desc: 'Магия бобриных зубов' },
    { id: 'crown', kind: 'hat', name: 'Корона', price: 400, desc: 'Король джунглей' },
    { id: 'sunglasses', kind: 'glasses', name: 'Тёмные очки', price: 50, desc: 'Слишком крут для джунглей' },
    { id: 'glasses3d', kind: 'glasses', name: '3D-очки', price: 70, desc: 'Джунгли стали объёмными' },
    { id: 'pinkglasses', kind: 'glasses', name: 'Розовые очки', price: 80, desc: 'Мир прекрасен' },
    { id: 'monocle', kind: 'glasses', name: 'Монокль', price: 100, desc: 'Весьма изысканно' },
    { id: 'choco', kind: 'skin', name: 'Шоколадный', price: 150, desc: 'Тёмный, как горький шоколад' },
    { id: 'polar', kind: 'skin', name: 'Полярный', price: 200, desc: 'Белый бобёр с севера' },
    { id: 'pink', kind: 'skin', name: 'Розовый', price: 250, desc: 'Самый заметный бобёр' },
    { id: 'gold', kind: 'skin', name: 'Золотой', price: 1000, desc: 'Сверкает на бегу' },
    { id: 'bubbles', kind: 'trail', name: 'Пузыри', price: 60, desc: 'За бобром тянутся пузыри' },
    { id: 'stars', kind: 'trail', name: 'Звёздочки', price: 120, desc: 'Сыплются звёзды' },
    { id: 'rainbow', kind: 'trail', name: 'Радуга', price: 300, desc: 'Радужный след' },
    // ---- зимний магазин: открывается, когда добежишь до зимы ----
    { id: 'snowball', kind: 'boost', winter: true, name: 'Снежок', price: 70, give: 1,
      desc: 'На 1 забег: бобёр кидает снежок, ямы замерзают — в них не провалиться' },
    { id: 'sled', kind: 'boost', winter: true, name: 'Санки', price: 120, give: 1,
      desc: `Первые ${SLED_TIME} сек едешь на санках быстрее и сносишь препятствия (ямы — нет)` },
    { id: 'pompom', kind: 'hat', winter: true, name: 'Шапка с помпоном', price: 60, desc: 'Тепло и уютно' },
    { id: 'ushanka', kind: 'hat', winter: true, name: 'Ушанка', price: 110, desc: 'Никакой мороз не страшен' },
    { id: 'santa', kind: 'hat', winter: true, name: 'Колпак Деда Мороза', price: 200, desc: 'Хо-хо-хо!' },
    { id: 'skimask', kind: 'glasses', winter: true, name: 'Лыжная маска', price: 90, desc: 'Для скоростного спуска' },
    { id: 'frosty', kind: 'skin', winter: true, name: 'Ледяной', price: 400, desc: 'Бобёр из вечной мерзлоты' },
    { id: 'snowflakes', kind: 'trail', winter: true, name: 'Снежинки', price: 100, desc: 'За бобром кружат снежинки' },
    { id: 'aurora', kind: 'trail', winter: true, name: 'Северное сияние', price: 350, desc: 'Переливающийся след' },
    // ---- конфетный магазин: открывается, когда добежишь до Конфетной страны ----
    { id: 'gum', kind: 'boost', candy: true, name: 'Жвачка', price: 90, give: 1,
      desc: `Первые ${GUM_TIME} сек бобёр надувает пузырь: прыгает выше и падает медленно` },
    { id: 'bear', kind: 'boost', candy: true, name: 'Мармеладный мишка', price: 160, give: 1,
      desc: `Первые ${BEAR_TIME} сек мишка рулит сам: бобёр прыгает через препятствия и ямы без тебя` },
    { id: 'cupcake', kind: 'hat', candy: true, name: 'Кекс', price: 120, desc: 'С кремом и вишенкой' },
    { id: 'heartglasses', kind: 'glasses', candy: true, name: 'Очки-сердечки', price: 80, desc: 'Влюблён в конфеты' },
    { id: 'strawberry', kind: 'skin', candy: true, name: 'Клубничный', price: 300, desc: 'Сладкий, как клубничное варенье' },
    { id: 'mint', kind: 'skin', candy: true, name: 'Мятный', price: 220, desc: 'Свежий, как мятный леденец' },
    { id: 'sprinkles', kind: 'trail', candy: true, name: 'Посыпка', price: 100, desc: 'За бобром сыплется цветная посыпка' },
    { id: 'hearts', kind: 'trail', candy: true, name: 'Сердечки', price: 150, desc: 'Бобёр бежит, сердечки летят' },
    // ---- водный магазин: открывается, когда доплывёшь до подводного мира ----
    { id: 'flippers', kind: 'boost', water: true, name: 'Ласты', price: 100, give: 1,
      desc: `Первые ${FLIP_TIME} сек — лишний прыжок в воздухе: гребок ластами` },
    { id: 'dolphin', kind: 'boost', water: true, name: 'Дельфин', price: 180, give: 1,
      desc: `Старт верхом на дельфине: ${DOLPHIN_TIME} сек плывёшь волнами над всем и собираешь монетки` },
    { id: 'shield', kind: 'boost', water: true, name: 'Пузырь-щит', price: 60, give: 1,
      desc: 'На 1 забег: пузырь вокруг бобра спасает от одного удара о препятствие' },
    { id: 'divemask', kind: 'glasses', water: true, name: 'Маска с трубкой', price: 90, desc: 'Для настоящих ныряльщиков' },
    { id: 'octopus', kind: 'hat', water: true, name: 'Шапка-осьминог', price: 160, desc: 'Восемь щупалец обнимают голову' },
    { id: 'captain', kind: 'hat', water: true, name: 'Капитанская фуражка', price: 130, desc: 'Свистать всех наверх!' },
    { id: 'mermaid', kind: 'skin', water: true, name: 'Русалочий', price: 350, desc: 'Бирюзовый с фиолетовым хвостом' },
    { id: 'shark', kind: 'skin', water: true, name: 'Акулий', price: 250, desc: 'Гроза морских глубин' },
    { id: 'fish', kind: 'trail', water: true, name: 'Рыбки', price: 140, desc: 'За бобром плывёт стайка рыбок' },
    { id: 'pearls', kind: 'trail', water: true, name: 'Жемчуг', price: 200, desc: 'Сыплются жемчужины' },
  ];
  const BOOST_IDS = SHOP.filter((i) => i.kind === 'boost').map((i) => i.id);
  const WEAR_KINDS = ['hat', 'glasses', 'skin', 'trail'];
  const SECTIONS = [
    { title: 'Бонусы', note: 'включаются сами в начале забега', kind: 'boost' },
    { title: 'Шапки', note: 'покупаешь один раз, надеваешь когда хочешь', kind: 'hat' },
    { title: 'Очки', kind: 'glasses' },
    { title: 'Окрас', kind: 'skin' },
    { title: 'Следы', note: 'видны во время бега', kind: 'trail' },
    { title: '❄ Зимний магазин', note: 'открывается, когда добежишь до зимы', winter: true },
    { title: '🍭 Конфетный магазин', note: 'открывается, когда добежишь до Конфетной страны', candy: true },
    { title: '🌊 Водный магазин', note: 'открывается, когда доберёшься до подводного мира', water: true },
  ];

  // Окрасы бобра
  const PALETTES = {
    default: { body: '#a8642f', belly: '#f2cfa0', ear: '#8f5427', tail: '#5b3a1e', footB: '#6b3d1c', footF: '#8a4f22', arm: '#9a5a28' },
    choco: { body: '#5e3a22', belly: '#c99a6e', ear: '#4a2c18', tail: '#2e1c10', footB: '#3e2614', footF: '#523220', arm: '#56341e' },
    polar: { body: '#e9eef3', belly: '#ffffff', ear: '#c9d3de', tail: '#95a2b2', footB: '#b3becb', footF: '#cfd8e2', arm: '#dbe3eb' },
    pink: { body: '#f28cb8', belly: '#ffd6e8', ear: '#e06a9e', tail: '#b84a7c', footB: '#c95a8c', footF: '#e07aa8', arm: '#ea80ae' },
    gold: { body: '#f0b52a', belly: '#fff0b0', ear: '#d4951a', tail: '#a8700e', footB: '#b88010', footF: '#d49a1e', arm: '#e0a822' },
    strawberry: { body: '#e5484d', belly: '#ffd1d6', ear: '#c73a40', tail: '#9c2a30', footB: '#a83238', footF: '#c94048', arm: '#d9444b' },
    mermaid: { body: '#3fb8a6', belly: '#c8f5ea', ear: '#2e9a8a', tail: '#7b4fd6', footB: '#2a8c7d', footF: '#38a796', arm: '#36ad9c' },
    shark: { body: '#7f93a8', belly: '#eef3f7', ear: '#6a7d92', tail: '#56687c', footB: '#5b6e82', footF: '#71859a', arm: '#7689a0' },
    mint: { body: '#7fd6b5', belly: '#e9fff5', ear: '#5fbf9c', tail: '#3a9478', footB: '#46a585', footF: '#62bf9e', arm: '#72ccab' },
    frosty: { body: '#9fd2f0', belly: '#e6f6ff', ear: '#7ab8de', tail: '#4f8fbf', footB: '#5e9fcc', footF: '#7fb9e0', arm: '#8ec6ea' },
  };

  // ---------- Музыка (свои мелодии, синтез WebAudio) ----------
  // calm — лёгкая фоновая, tense — неспокойная на большой скорости, parade — парадный марш на суперспособностях
  const TENSE_ON = 560, TENSE_OFF = 520;   // скорость, с которой включается / выключается неспокойная музыка
  const bars = (...b) => b.flat();
  // бас «корень-квинта-октава-квинта» по аккордам, по такту на аккорд
  const rootFifth = (roots) => roots.flatMap((r) => [[[r], 1], [[r + 7], 1], [[r + 12], 1], [[r + 7], 1]]);
  // «умпа»: низкий бас на 1 и 3, аккорд на 2 и 4
  const oomPah = (chords) => chords.flatMap(([r, c]) => [[[r], 1], [c, 1], [[r - 5], 1], [c, 1]]);

  const CALM_MEL = bars(
    [[76, 0.5], [79, 0.5], [81, 1], [79, 0.5], [76, 0.5], [74, 1]],
    [[72, 0.5], [74, 0.5], [76, 0.5], [79, 0.5], [76, 2]],
    [[81, 0.5], [79, 0.5], [76, 0.5], [74, 0.5], [72, 1], [74, 1]],
    [[76, 1], [74, 0.5], [72, 0.5], [74, 2]],
    [[76, 0.5], [79, 0.5], [81, 1], [79, 0.5], [76, 0.5], [74, 1]],
    [[72, 0.5], [74, 0.5], [76, 0.5], [79, 0.5], [81, 2]],
    [[79, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [69, 1], [72, 1]],
    [[74, 1], [76, 0.5], [74, 0.5], [72, 2]],
  );
  const TENSE_BASS_BAR = (r, hi, last) => [r, r, hi, r, r, hi, r, last].map((n) => [[n], 0.5]);
  const TENSE_DRUM_BAR = [['k', 0.5], ['h', 0.5], ['s', 0.5], ['h', 0.5], ['k', 0.5], ['k', 0.5], ['s', 0.5], ['h', 0.5]];
  const PARADE_DRUM_BAR = [['k', 1], ['s', 1], ['k', 1], ['s', 0.5], ['s', 0.5]];
  const PARADE_ROLL_BAR = [['k', 1], ['s', 1], ['s', 0.25], ['s', 0.25], ['s', 0.25], ['s', 0.25], ['s', 1]];

  const TRACKS = {
    calm: {
      bpm: () => 100,
      lead: { wave: 'triangle', vol: 0.05 },
      bassInst: { wave: 'sine', vol: 0.05 },
      drumVol: 0.45,
      mel: CALM_MEL,
      bass: rootFifth([48, 45, 41, 43, 48, 41, 45, 43]),
      drums: Array(4).fill([[null, 0.5], ['h', 0.5]]).flat(),
    },
    tense: {
      // темп растёт со скоростью бобра
      bpm: () => 124 + Math.max(0, Math.min(1, (speed - TENSE_ON) / (MAX_SPEED - TENSE_ON))) * 46,
      lead: { wave: 'square', vol: 0.028, filter: 2200 },
      bassInst: { wave: 'sawtooth', vol: 0.045, filter: 700 },
      drumVol: 1,
      mel: bars(
        [[69, 0.5], [72, 0.5], [76, 0.5], [81, 0.5], [79, 1], [76, 1]],
        [[77, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [71, 1], [76, 1]],
        [[77, 0.5], [81, 0.5], [84, 0.5], [81, 0.5], [79, 1], [77, 1]],
        [[76, 0.5], [80, 0.5], [83, 0.5], [88, 0.5], [86, 1], [83, 1]],
      ),
      bass: bars(TENSE_BASS_BAR(45, 57, 55), TENSE_BASS_BAR(45, 57, 55), TENSE_BASS_BAR(41, 53, 52), TENSE_BASS_BAR(40, 52, 47)),
      drums: Array(4).fill(TENSE_DRUM_BAR).flat(),
    },
    parade: {
      bpm: () => 116,
      lead: { wave: 'sawtooth', vol: 0.035, filter: 1700 },
      bassInst: { wave: 'triangle', vol: 0.06 },
      drumVol: 1,
      mel: bars(
        [[67, 0.75], [67, 0.25], [72, 1], [76, 1], [79, 1]],
        [[76, 0.75], [72, 0.25], [76, 1], [79, 2]],
        [[81, 0.75], [79, 0.25], [77, 1], [76, 1], [74, 1]],
        [[72, 0.5], [74, 0.5], [76, 0.5], [77, 0.5], [79, 2]],
        [[67, 0.75], [67, 0.25], [72, 1], [76, 1], [79, 1]],
        [[84, 0.75], [83, 0.25], [81, 1], [79, 2]],
        [[77, 0.75], [81, 0.25], [79, 1], [76, 1], [74, 1]],
        [[72, 1], [67, 1], [72, 2]],
      ),
      bass: oomPah([[48, [52, 55]], [48, [52, 55]], [41, [45, 48]], [43, [47, 50]], [48, [52, 55]], [41, [45, 48]], [43, [47, 50]], [48, [52, 55]]]),
      drums: bars(PARADE_DRUM_BAR, PARADE_DRUM_BAR, PARADE_DRUM_BAR, PARADE_ROLL_BAR, PARADE_DRUM_BAR, PARADE_DRUM_BAR, PARADE_DRUM_BAR, PARADE_ROLL_BAR),
    },
  };

  // ---------- Canvas ----------
  const canvas = document.getElementById('game');
  const stage = document.getElementById('stage');
  const ui = document.getElementById('ui');
  const mainCtx = canvas.getContext('2d');
  let ctx = mainCtx;               // подменяется при рисовании иконок магазина
  let scale = 1;

  // опорные точки раскладки меню / паузы / итогов (в экранных px)
  const LAY = { menu: 0, pause: 0, over: 0 };

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const ratio = innerHeight / innerWidth;
    portrait = ratio >= 1.25;
    if (portrait) {
      SW = 540;
      SH = Math.round(Math.min(1300, SW * ratio));
      const k = SW / VIEW_W;
      const gy = Math.round(SH * 0.72); // где на экране линия земли
      // бобёр на BEAVER_SHIFT css-px правее, чем при CAM_X (пересчёт в логические px экрана)
      const sc = Math.min(innerWidth / SW, innerHeight / SH);
      view = { k, x: -CAM_X * k + BEAVER_SHIFT / sc, y: gy - GROUND * k };
      LAY.menu = Math.round(SH * 0.11);
      LAY.pause = Math.round(SH * 0.27);
      LAY.over = Math.round(SH * 0.12);
    } else {
      SW = W; SH = H;
      view = { k: 1, x: 0, y: 0 };
    }
    VL = -view.x / view.k; VR = (SW - view.x) / view.k;
    VT = -view.y / view.k; VB = (SH - view.y) / view.k;
    MUTE_BTN.x = SW - 48;
    PAUSE_BTN.x = SW - 92;

    scale = Math.min(innerWidth / SW, innerHeight / SH);
    canvas.style.width = SW * scale + 'px';
    canvas.style.height = SH * scale + 'px';
    stage.style.width = SW * scale + 'px';
    stage.style.height = SH * scale + 'px';
    ui.style.width = SW + 'px';
    ui.style.height = SH + 'px';
    ui.style.transform = `scale(${scale})`;
    document.body.classList.toggle('portrait', portrait);
    const setTop = (id, y) => { document.getElementById(id).style.top = portrait ? y + 'px' : ''; };
    setTop('menuButtons', LAY.menu + 212);
    setTop('pauseButtons', LAY.pause + 62);
    setTop('overButtons', LAY.over + 300);
    canvas.width = Math.round(SW * scale * dpr);
    canvas.height = Math.round(SH * scale * dpr);
    mainCtx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }
  addEventListener('resize', resize);
  resize();

  const bg = new Image();
  let bgReady = false;
  bg.onload = () => { bgReady = true; };
  bg.src = 'game-scene.jpg';
  const bgWinter = new Image();
  let bgWinterReady = false;
  bgWinter.onload = () => { bgWinterReady = true; };
  bgWinter.src = 'winter-scene.jpg';
  const bgCandy = new Image();
  let bgCandyReady = false;
  bgCandy.onload = () => { bgCandyReady = true; };
  bgCandy.src = 'candy-scene.jpg';
  const bgWater = new Image();
  let bgWaterReady = false;
  bgWater.onload = () => { bgWaterReady = true; };
  bgWater.src = 'water-scene.jpg';

  // ---------- Сохранение ----------
  function loadSave() {
    const d = {
      coins: 0, best: 0,
      inv: Object.fromEntries(BOOST_IDS.map((id) => [id, 0])),
      owned: {}, hat: null, glasses: null, skin: null, trail: null,
      winter: false,       // до зимы хоть раз добежал — открыт зимний магазин
      candy: false,        // до Конфетной страны добежал — открыт конфетный магазин
      water: false,        // до подводного мира добрался — открыт водный магазин
    };
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && typeof s.coins === 'number') {
        d.coins = Math.max(0, s.coins | 0);
        d.best = Math.max(0, s.best | 0);
        if (s.inv) for (const id of BOOST_IDS) d.inv[id] = Math.max(0, s.inv[id] | 0);
        if (s.owned) for (const it of SHOP) if (it.kind !== 'boost' && s.owned[it.id]) d.owned[it.id] = true;
        for (const k of WEAR_KINDS) if (d.owned[s[k]]) d[k] = s[k];
        d.winter = !!s.winter;
        d.candy = !!s.candy;
        d.water = !!s.water;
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
  // шум (прибой, всплеск): белый шум через фильтр с огибающей
  let noiseBuf = null;
  function noise(dur, vol, type, f0, f1, attack = 0.02, delay = 0) {
    if (!actx || muted) return;
    if (!noiseBuf) {
      const len = actx.sampleRate * 2;
      noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = actx.currentTime + delay;
    const src = actx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = actx.createBiquadFilter();
    f.type = type; f.Q.value = 0.8;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(actx.destination);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + dur + 0.05);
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
    rocket() { tone(120, 0.6, 'sawtooth', 0.07, 600); },
    winter() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.5, 'sine', 0.06, null, i * 0.12)); },
    throwBall() { tone(500, 0.12, 'sine', 0.08, 200); },
    water() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'sine', 0.07, f * 1.02, i * 0.08)); },
    bubble() { tone(600, 0.12, 'sine', 0.05, 1200); },
    // волна набегает и откатывается; k — насколько близко море (0..1)
    waves(k = 1) {
      noise(2.4, 0.05 + 0.13 * k, 'lowpass', 280, 1100, 1.0);
      noise(1.8, 0.015 + 0.04 * k, 'bandpass', 2600, 1400, 0.9, 0.5);
    },
    splash() {
      noise(0.8, 0.35, 'lowpass', 3500, 250, 0.01);
      tone(520, 0.3, 'sine', 0.08, 130);
      for (let i = 0; i < 5; i++) tone(380 + i * 90, 0.09, 'sine', 0.05, 1100 + i * 120, 0.25 + i * 0.11);
    },
    glug() { for (let i = 0; i < 3; i++) tone(260 + Math.random() * 200, 0.08, 'sine', 0.05, 800, i * 0.13); },
    pop() { tone(900, 0.08, 'square', 0.06, 300); },
    candy() { [784, 988, 1175, 1568, 1319, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.07, null, i * 0.09)); },
    boing() { tone(180, 0.35, 'sine', 0.16, 720); tone(360, 0.2, 'triangle', 0.05, 1100, 0.03); },
    sticky() { tone(140, 0.12, 'sine', 0.05, 90); },
    smash() { tone(160, 0.18, 'square', 0.08, 60); tone(900, 0.1, 'triangle', 0.05, 400, 0.02); },
  };

  // ---------- Музыкальный движок ----------
  const mus = { track: null, lanes: null, buses: {}, master: null, noise: null };
  const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function musicInit() {
    if (mus.master || !actx) return;
    mus.master = actx.createGain();
    mus.master.gain.value = muted ? 0 : 1;
    mus.master.connect(actx.destination);
    for (const k of Object.keys(TRACKS)) {
      const g = actx.createGain();
      g.gain.value = 0;
      g.connect(mus.master);
      mus.buses[k] = g;
    }
    const len = actx.sampleRate;
    mus.noise = actx.createBuffer(1, len, actx.sampleRate);
    const d = mus.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  function synth(midi, t, dur, inst, bus) {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = inst.wave;
    o.frequency.setValueAtTime(midiHz(midi), t);
    const rel = Math.min(0.12, dur * 0.35);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(inst.vol, t + 0.012);
    g.gain.setValueAtTime(inst.vol, t + Math.max(0.015, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (inst.filter) {
      const f = actx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = inst.filter;
      node = node.connect(f);
    }
    node.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function drum(kind, t, vol, bus) {
    const g = actx.createGain();
    g.connect(bus);
    if (kind === 'k') {
      const o = actx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.1);
      g.gain.setValueAtTime(0.14 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g); o.start(t); o.stop(t + 0.18);
      return;
    }
    const src = actx.createBufferSource();
    src.buffer = mus.noise;
    const f = actx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = kind === 's' ? 1500 : 7000;
    const v = (kind === 's' ? 0.08 : 0.035) * vol;
    const len = kind === 's' ? 0.13 : 0.04;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g);
    src.start(t, Math.random() * 0.5); src.stop(t + len + 0.02);
  }

  // какая музыка должна играть сейчас
  function desiredTrack() {
    if (state === 'play') {
      if (run.rocket || run.sled || run.stilts || run.gum || run.bear || run.dolphin || run.flippers) return 'parade';
      if (speed >= TENSE_ON || (mus.track === 'tense' && speed >= TENSE_OFF)) return 'tense';
      return 'calm';
    }
    if (state === 'menu' || state === 'over' || (state === 'shop' && shopReturn !== 'paused')) return 'calm';
    return null; // пауза, падение, магазин посреди забега — тишина
  }

  function fadeBus(name, to, now) {
    const g = mus.buses[name].gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(to, now + 0.45);
  }

  function musicSetTrack(name) {
    if (name === mus.track) return;
    const now = actx.currentTime;
    if (mus.track) fadeBus(mus.track, 0, now);
    mus.track = name;
    if (name) {
      fadeBus(name, 1, now);
      const start = now + 0.05;
      mus.lanes = { mel: { i: 0, next: start }, bass: { i: 0, next: start }, drums: { i: 0, next: start } };
    }
  }

  function musicTick() {
    if (!actx) return;
    musicInit();
    musicSetTrack(desiredTrack());
    if (!mus.track) return;
    const tr = TRACKS[mus.track];
    const bus = mus.buses[mus.track];
    const now = actx.currentTime;
    const L = mus.lanes;
    if (L.mel.next < now - 0.3) { // после паузы вкладки — начинаем с текущего момента
      for (const k of Object.keys(L)) L[k].next = now + 0.05;
    }
    const beat = 60 / tr.bpm();
    const ahead = now + 0.2;
    for (const lane of ['mel', 'bass', 'drums']) {
      const evs = tr[lane];
      const st = L[lane];
      while (st.next < ahead) {
        const [x, d] = evs[st.i];
        const dur = d * beat;
        if (x !== null) {
          if (lane === 'mel') synth(x, st.next, dur * 0.9, tr.lead, bus);
          else if (lane === 'bass') for (const n of x) synth(n, st.next, dur * 0.8, tr.bassInst, bus);
          else drum(x, st.next, tr.drumVol, bus);
        }
        st.next += dur;
        st.i = (st.i + 1) % evs.length;
      }
    }
  }

  // ---------- Состояние ----------
  // menu | play | paused | dying | over | shop
  let state = 'menu';
  let shopReturn = 'menu';
  let speed = 0, dist = 0, runCoins = 0, time = 0;
  let obstacles = [], pits = [], coins = [], particles = [], popups = [];
  let nextSpawn = 0, newBest = false, shake = 0, overAt = 0;
  let bgX = 0, groundX = 0, clock = 0, trailT = 0, banner = null;
  // мир: summer | winter; zoneBlend плавно идёт 0 → 1 при переходе в зиму
  let zone = 'summer', zoneBlend = 0; // забег всегда начинается летом
  let ices = [];                   // скользкие ледяные участки (только зимой)
  let worldV = 0;                  // текущая скорость мира (для автопилота)
  let candyBlend = 0;              // 0 → 1 при переходе из зимы в Конфетную страну
  let jellies = [];                // желейные батуты (только в Конфетной стране)
  let caramels = [];               // липкая карамель — замедляет
  let waterBlend = 0;              // 0 → 1 при переходе из Конфетной страны под воду
  let vents = [];                  // пузырьковые фонтаны: поднимают бобра вверх
  let currents = [];               // подводные течения: разгоняют
  // пляж между Конфетной страной и морем: { x — где начинается спуск в воду, dive — бобёр уже заходит в воду }
  let shore = null;
  let camDY = 0;                   // камера опускается вслед за бобром под воду
  let diveFade = 0;                // синяя заливка экрана при погружении
  const BEACH_M = 30;              // за сколько метров до подводного мира начинается пляж
  const SAND_W = 700;              // ширина песчаной полосы перед водой
  const SLOPE = 0.6;               // крутизна спуска в воду
  const SEA_Y = GROUND + 4;        // уровень воды
  let platforms = [];              // второй ярус: доски / льдины / вафли на разной высоте
  const PLAT_H = 18;               // толщина платформы
  let iceF = 1;                    // множитель скорости на льду
  const snow = Array.from({ length: 110 }, () => ({ x: Math.random() * SW, y: Math.random() * SH, r: 1 + Math.random() * 2.2, s: 30 + Math.random() * 50, ph: Math.random() * 6.28 }));
  // активные бонусы текущего забега
  const RUN_DEFAULT = {
    stilts: false, stiltT: 0, rocket: false, rocketT: 0, magnet: false, double: false, clover: false,
    snowball: false, sled: false, sledT: 0, logsUsed: 0, enteredWinter: false,
    gum: false, gumT: 0, bear: false, bearT: 0, bearPit: null, enteredCandy: false,
    flippers: false, flipT: 0, dolphin: false, dolphinT: 0, shield: false, enteredWater: false,
  };
  const run = { ...RUN_DEFAULT };

  const beaver = {
    y: GROUND, vy: 0, onGround: true, jumps: 0, coyote: 0, buffer: 0,
    runT: 0, spin: 0, squash: 0, rot: 0, dieType: null, inv: 0, plat: null,
  };

  const maxJumps = () => (save.hat === 'propeller' ? 3 : 2) + (run.flippers ? 1 : 0);
  const floorY = () => (run.stilts ? GROUND - STILT_H : GROUND);

  function reset() {
    speed = START_SPEED; dist = 0; runCoins = 0; time = 0;
    obstacles = []; pits = []; coins = []; particles = []; popups = []; ices = []; jellies = []; caramels = []; platforms = []; vents = []; currents = [];
    nextSpawn = 520; iceF = 1;
    zone = 'summer';
    zoneBlend = 0; candyBlend = 0; waterBlend = 0;
    newBest = false; shake = 0; banner = null;
    shore = null; camDY = 0; diveFade = 0;
    Object.assign(run, RUN_DEFAULT);
    Object.assign(beaver, {
      y: GROUND, vy: 0, onGround: true, jumps: 0, coyote: 0, buffer: 0,
      spin: 0, squash: 0, rot: 0, dieType: null, inv: 0, plat: null,
    });
  }

  // Начало забега: расходуем бонусы из инвентаря
  function startRun() {
    reset();
    if (save.inv.stilts > 0) { save.inv.stilts--; run.stilts = true; run.stiltT = STILT_TIME; beaver.y = GROUND - STILT_H; }
    if (save.inv.magnet > 0) { save.inv.magnet--; run.magnet = true; }
    if (save.inv.double > 0) { save.inv.double--; run.double = true; }
    if (save.inv.clover > 0) { save.inv.clover--; run.clover = true; }
    if (save.inv.sled > 0) { save.inv.sled--; run.sled = true; run.sledT = SLED_TIME; }
    if (save.inv.gum > 0) { save.inv.gum--; run.gum = true; run.gumT = GUM_TIME; }
    if (save.inv.bear > 0) { save.inv.bear--; run.bear = true; run.bearT = BEAR_TIME; }
    if (save.inv.snowball > 0) {
      save.inv.snowball--; run.snowball = true;
      // бобёр кидает снежок вперёд
      spawnParticle({ x: BX + 20, y: beaver.y - 40, vx: 520, vy: -620, g: 1300, max: 1.1, size: 9, color: '#ffffff', shape: 'ball' });
      sfx.throwBall();
      popup(BX + 120, beaver.y - 80, 'Снежок! Ямы замёрзли', '#d6f0ff', 20);
    }
    if (save.inv.flippers > 0) { save.inv.flippers--; run.flippers = true; run.flipT = FLIP_TIME; }
    if (save.inv.shield > 0) { save.inv.shield--; run.shield = true; }
    if (save.inv.dolphin > 0 && save.inv.rocket <= 0) {
      save.inv.dolphin--; run.dolphin = true; run.dolphinT = DOLPHIN_TIME;
      beaver.y = GROUND - 150; beaver.onGround = false;
      sfx.water();
    }
    if (save.inv.rocket > 0) {
      save.inv.rocket--; run.rocket = true; run.rocketT = ROCKET_TIME;
      beaver.y = ROCKET_Y; beaver.onGround = false;
      sfx.rocket();
    }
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
    if (mus.master) mus.master.gain.setValueAtTime(muted ? 0 : 1, actx.currentTime);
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
    if (state === 'play' && inRect(toCanvas(e), PAUSE_BTN)) { state = 'paused'; return; }
    e.preventDefault();
    press();
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (state === 'shop') {
      if (e.code === 'Escape' || (e.code === 'KeyS' && !e.repeat)) closeShop();
      if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
      return;
    }
    if (e.code === 'KeyM') { toggleMute(); return; }
    // P — пауза / продолжить
    if (e.code === 'KeyP' && !e.repeat) {
      if (state === 'play') state = 'paused';
      else if (state === 'paused') state = 'play';
      return;
    }
    // S — магазин: из меню, с экрана итогов и прямо из забега (игра встаёт на паузу)
    if (e.code === 'KeyS' && !e.repeat &&
      (state === 'menu' || state === 'play' || state === 'paused' || (state === 'over' && overReady()))) {
      openShop();
      return;
    }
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
    if (shore && shore.dive) return; // заходит в воду — прыгать нельзя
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

  // gem: null — обычная монетка, 'crystal' — кристалл, 'candy' — конфета, 'pearl' — жемчужина (все по 5 монет)
  function addCoin(x, y, gem = null) { coins.push({ x, y, phase: Math.random() * 6.28, gone: false, mag: false, gem }); }

  // Дуга монеток: центр cx, n штук, высота дуги height над baseY
  function coinArc(cx, n, spacing, baseY, height) {
    const mid = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const u = (i - mid) / mid;
      addCoin(cx + (i - mid) * spacing, baseY - height * (1 - u * u));
    }
  }

  // зимой те же препятствия выглядят по-зимнему: бревно → сугроб, камень → льдина, пень → снеговик
  const WINTER_OBST = { log: 'drift', rock: 'iceblock', stump: 'snowman' };
  // в Конфетной стране: бревно → шоколадка, камень → мармеладный мишка, пень → леденец
  const CANDY_OBST = { log: 'choco', rock: 'gummy', stump: 'lolly' };
  // под водой: бревно → сундук, камень → морской ёж, пень → коралл
  const WATER_OBST = { log: 'chest', rock: 'urchin', stump: 'coral' };
  const GUMMY_COLORS = ['#ff4d6d', '#4fd65a', '#ffb020', '#9a5cff', '#ff7a2f'];
  function addObstacle(type, x) {
    if (zone === 'winter') type = WINTER_OBST[type];
    else if (zone === 'candy') type = CANDY_OBST[type];
    else if (zone === 'water' && WATER_OBST[type]) type = WATER_OBST[type];
    const sizes = {
      log: [72, 40], rock: [52, 54], stump: [56, 86], drift: [84, 38], iceblock: [52, 56], snowman: [52, 92],
      choco: [78, 40], gummy: [50, 56], lolly: [54, 92],
      chest: [70, 48], urchin: [52, 46], coral: [58, 90], medusa: [46, 52],
    };
    const [w, h] = sizes[type];
    const o = { type, x, w, h };
    if (type === 'gummy') o.color = GUMMY_COLORS[Math.random() * GUMMY_COLORS.length | 0];
    if (type === 'lolly') o.color = Math.random() < 0.5 ? '#ff5fa8' : '#3fb6ff';
    if (type === 'coral') o.color = Math.random() < 0.5 ? '#ff6b5e' : '#e05ac8';
    if (type === 'medusa') { o.float = true; o.baseY = GROUND - rand(150, 200); o.ph = Math.random() * 6.28; }
    obstacles.push(o);
    return o;
  }

  // медуза парит в воде и колышется вверх-вниз; задевать нельзя (под ней можно пробежать)
  const obstTop = (o) => (o.float ? o.baseY + Math.sin(clock * 2.2 + o.ph) * 30 : GROUND - o.h);

  function pick(pool) {
    const total = pool.reduce((s, p) => s + p[1], 0);
    let r = Math.random() * total;
    for (const [name, wgt] of pool) { if ((r -= wgt) <= 0) return name; }
    return pool[0][0];
  }

  function spawnChunk(force) {
    const x0 = W + 60;
    const lvl = Math.min(1, time / 90);          // 0 → 1 за полторы минуты
    const sp = 36 * speed / START_SPEED;         // шаг монет в дуге растёт со скоростью
    let len = 0;

    const luck = run.clover ? 2.5 : 1;
    const winter = zone === 'winter';
    const candy = zone === 'candy';
    const water = zone === 'water';
    const type = force || pick([
      ['coins', 3 * luck], ['log', 3], ['rock', 3], ['pit', 2 + 2 * lvl],
      ['stump', 1 + 2 * lvl], ['high', 1.5 * luck], ['combo', 3 * lvl],
      ['ice', winter ? 2.5 : 0],
      ['jelly', candy ? 2.5 : 0], ['caramel', candy ? 2 : 0],
      ['plats', 3],
      ['vent', water ? 2.5 : 0], ['current', water ? 2 : 0], ['medusa', water ? 2.5 : 0],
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
        const gem = water ? 'pearl' : candy ? 'candy' : winter ? 'crystal' : null;
        for (let i = 0; i < n; i++) addCoin(x0 + i * 40, GROUND - 240, gem && i === 1 && Math.random() < 0.6 ? gem : null);
        len = n * 40;
        break;
      }
      case 'ice': { // скользкий лёд: бобёр разгоняется
        const w = rand(280, 460);
        ices.push({ x: x0, w });
        for (let x = 40; x < w - 20; x += 46) addCoin(x0 + x, GROUND - 32);
        if (Math.random() < 0.5) addCoin(x0 + w / 2, GROUND - 200, 'crystal');
        len = w;
        break;
      }
      case 'plats': { // второй ярус: 2–4 платформы лесенкой на разной высоте, внизу — помеха
        const n = 2 + (Math.random() * 3 | 0);
        const kind = zone;
        const gem = water ? 'pearl' : candy ? 'candy' : winter ? 'crystal' : null;
        let x = x0, h = rand(95, 125);
        for (let i = 0; i < n; i++) {
          const w = rand(170, 270);
          platforms.push({ x, y: GROUND - h, w, kind, seed: Math.random() * 1000 | 0 });
          for (let cx = x + 28; cx < x + w - 20; cx += 44) addCoin(cx, GROUND - h - 32);
          if (gem && i === n - 1 && Math.random() < 0.5) addCoin(x + w / 2, GROUND - h - 110, gem);
          x += w + rand(80, 150) * speed / START_SPEED;
          // следующая выше или ниже, но так, чтобы допрыгнуть одним прыжком
          h = Math.max(95, Math.min(250, h + (Math.random() < 0.6 ? rand(40, 90) : -rand(40, 80))));
        }
        const span = x - x0;
        // внизу что-то мешает — наверху безопаснее (только низкие препятствия, чтобы не упирались в доски)
        const r = Math.random();
        if (r < 0.45) addObstacle(Math.random() < 0.5 ? 'log' : 'rock', x0 + span * rand(0.3, 0.6));
        else if (r < 0.8) pits.push({ x: x0 + span * rand(0.3, 0.55), w: Math.min(200, rand(110, 160) + lvl * 40) });
        len = span;
        break;
      }
      case 'vent': { // пузырьковый фонтан: поднимает бобра, наверху монетки и жемчужина
        const w = 90;
        vents.push({ x: x0, w, t: 0 });
        const up = VENT_V / (GRAVITY * WATER_G);   // время подъёма до вершины
        const apex = x0 + w / 2 + speed * up;
        coinArc(apex, 6, sp * 1.1, GROUND - 110, 160);
        addCoin(apex, GROUND - 300, 'pearl');
        len = w + speed * up * 2;
        break;
      }
      case 'current': { // течение: на нём бобра несёт быстрее
        const w = rand(300, 460);
        currents.push({ x: x0, w });
        for (let x = 40; x < w - 20; x += 46) addCoin(x0 + x, GROUND - 32);
        len = w;
        break;
      }
      case 'medusa': { // 1–2 медузы; монетки внизу — значит, лучше не прыгать
        const n = 1 + (Math.random() < 0.5 ? 1 : 0);
        let x = x0;
        for (let i = 0; i < n; i++) {
          const o = addObstacle('medusa', x);
          for (let k = -1; k <= 1; k++) addCoin(x + o.w / 2 + k * 40, GROUND - 32);
          if (Math.random() < 0.4) addCoin(x + o.w / 2, o.baseY - 70, 'pearl');
          x += o.w + speed * rand(0.5, 0.8);
        }
        len = x - x0;
        break;
      }
      case 'jelly': { // желейный батут: подбрасывает высоко, наверху дуга монет и конфета
        const w = 86;
        jellies.push({ x: x0, w, sq: 0 });
        const up = JELLY_V / GRAVITY;              // время подъёма до вершины
        const apex = x0 + w / 2 + speed * up;
        coinArc(apex, 6, sp * 1.15, GROUND - 120, 200);
        addCoin(apex, GROUND - 330, 'candy');
        len = w + speed * up * 2;
        break;
      }
      case 'caramel': { // липкая карамель: на ней бобёр бежит медленнее
        const w = rand(220, 360);
        caramels.push({ x: x0, w });
        for (let x = 40; x < w - 20; x += 46) addCoin(x0 + x, GROUND - 32);
        len = w;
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

    // клевер: дорожка монет в промежутке до следующего куска трассы
    if (run.clover) {
      for (let x = x0 + len + 70; x < x0 + nextSpawn - 70; x += 44) addCoin(x, GROUND - 32);
    }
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
    if (type === 'hit' && run.shield) { // пузырь-щит лопается вместо бобра
      run.shield = false;
      beaver.inv = 1.0;
      sfx.pop();
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2;
        spawnParticle({ x: BX + Math.cos(a) * 40, y: beaver.y - 30 + Math.sin(a) * 40, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, max: 0.4, size: rand(3, 6), color: 'rgba(200,240,255,0.95)', shape: 'ring' });
      }
      popup(BX, beaver.y - 80, 'Пузырь спас!', '#9fe6ff', 22);
      return;
    }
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
    updateSnow(dt);
    if (zone !== 'summer' && zoneBlend < 1) zoneBlend = Math.min(1, zoneBlend + dt / 2.5);
    if ((zone === 'candy' || zone === 'water') && candyBlend < 1) candyBlend = Math.min(1, candyBlend + dt / 2.5);
    if (zone === 'water' && waterBlend < 1) waterBlend = Math.min(1, waterBlend + dt / 2.5);
    if (!shore && diveFade > 0 && state !== 'paused') diveFade = Math.max(0, diveFade - dt / 0.8);

    if (state === 'menu' || state === 'shop') {
      // фон крутится только в меню; если магазин открыт из забега — мир стоит
      if (state === 'menu' || shopReturn === 'menu') { bgX += 40 * dt; groundX += 140 * dt; beaver.runT += dt * 9; }
      return;
    }
    if (state === 'over' || state === 'paused') return;

    const b = beaver;
    if (state === 'play') {
      time += dt;
      // при входе в зиму time обнуляется: скорость плавно сбрасывается до стартовой и снова растёт
      const target = Math.min(MAX_SPEED, START_SPEED + time * SPEED_GAIN);
      speed = speed > target ? speed + (target - speed) * Math.min(1, dt * 1.5) : target;
    } else if (state === 'dying' && b.dieType === 'hit') {
      speed = Math.max(0, speed - speed * 3 * dt);
    }

    // лёд разгоняет бобра, санки — тоже; карамель — тормозит
    const grounded = state === 'play' && !run.rocket && !run.dolphin && !run.stilts && beaver.onGround && !beaver.plat;
    const onIce = grounded && ices.some((i) => BX > i.x && BX < i.x + i.w);
    const onCaramel = grounded && caramels.some((c) => BX > c.x && BX < c.x + c.w);
    const onCurrent = grounded && currents.some((c) => BX > c.x && BX < c.x + c.w);
    const surf = onIce ? 1.35 : onCurrent ? 1.3 : onCaramel ? 0.68 : 1;
    iceF += (surf - iceF) * Math.min(1, dt * (surf !== 1 ? 3 : 1.5));
    const sledF = run.sled && !run.rocket ? 1.2 : 1;
    // мир едет влево (на ракете — гораздо быстрее)
    let v = state === 'play' && run.rocket ? ROCKET_SPEED : speed * iceF * sledF * (run.dolphin ? DOLPHIN_SPEED : 1);
    if (shore && shore.dive) v = Math.min(v, 300); // в воду заходит не спеша
    worldV = v;
    const dx = v * dt;
    if (state === 'play') dist += dx;

    if (state === 'play') {
      const m = dist / PX_PER_METER;
      // переход в зиму
      if (zone === 'summer' && m >= WINTER_AT_M) enterWinter();
      else if (zone === 'winter' && m >= CANDY_AT_M) enterCandy();
      else if (zone === 'candy' && !shore && m >= WATER_AT_M - BEACH_M) startBeach();
    }
    if (banner) { banner.t += dt; if (banner.t > 3) banner = null; }
    bgX += dx * 0.3; groundX += dx;
    for (const o of obstacles) o.x -= dx;
    for (const p of pits) p.x -= dx;
    for (const i of ices) i.x -= dx;
    for (const j of jellies) { j.x -= dx; j.sq = Math.max(0, j.sq - dt * 3); }
    for (const c of caramels) c.x -= dx;
    for (const p of platforms) p.x -= dx;
    for (const p of vents) p.x -= dx;
    for (const p of currents) p.x -= dx;
    for (const c of coins) c.x -= dx;
    if (shore) shore.x -= dx;
    for (const p of popups) p.x -= dx * 0.5;
    obstacles = obstacles.filter((o) => o.x + o.w > -60);
    pits = pits.filter((p) => p.x + p.w > -60);
    ices = ices.filter((i) => i.x + i.w > -60);
    jellies = jellies.filter((j) => j.x + j.w > -60);
    caramels = caramels.filter((c) => c.x + c.w > -60);
    platforms = platforms.filter((p) => p.x + p.w > -60);
    vents = vents.filter((p) => p.x + p.w > -60);
    currents = currents.filter((p) => p.x + p.w > -60);
    // пузыри из фонтанов
    for (const vt of vents) {
      if (vt.x > VR + 20) continue;
      vt.t += dt;
      if (Math.random() < dt * 22) spawnParticle({ x: vt.x + vt.w / 2 + rand(-22, 22), y: GROUND - 6, vx: -v + rand(-10, 10), vy: rand(-320, -220), max: rand(0.8, 1.2), size: rand(3, 7), color: 'rgba(210,240,255,0.9)', shape: 'ring' });
    }
    coins = coins.filter((c) => c.x > -40 && !c.gone);

    if (state === 'play') {
      nextSpawn -= dx;
      if (nextSpawn <= 0) { if (shore) nextSpawn = 400; else spawnChunk(); }
    }

    if (state === 'dying') {
      b.vy += GRAVITY * dt;
      b.y += b.vy * dt;
      if (b.dieType === 'hit') b.rot += dt * 9;
      if (b.y > H + 100) finish();
      return;
    }

    if (shore && state === 'play') {
      // шум прибоя: чем ближе вода, тем громче
      shore.wT -= dt;
      if (shore.wT <= 0) { shore.wT = 2.4; sfx.waves(Math.max(0.15, Math.min(1, 1 - (shore.x - BX) / 1500))); }
      if (!shore.dive && shore.x <= BX) startDive();
      if (shore.dive) { updateDive(dt, v); return; }
    }
    emitTrail(v, dt);
    if (run.rocket) updateRocket(dt);
    else if (run.dolphin) updateDolphin(dt);
    else updateWalking(dt);
    if (state !== 'play') return;

    b.buffer = Math.max(0, b.buffer - dt);
    b.inv = Math.max(0, b.inv - dt);
    if (onCaramel) {
      b.runT += dt * v / 70; // вязнет — ноги двигаются медленно
      if (Math.random() < dt * 10) spawnParticle({ x: BX + rand(-12, 12), y: GROUND - 2, vx: -v * 0.6, vy: rand(-90, -30), max: 0.35, size: rand(3, 5), color: '#e0952a', g: 600 });
      if (Math.random() < dt * 3) sfx.sticky();
    } else if (!onIce && !(run.sled && !run.stilts)) b.runT += dt * v / (run.stilts ? 80 : 40);
    else if (onIce && Math.random() < 0.5) {
      spawnParticle({ x: BX + rand(-10, 10), y: GROUND - 2, vx: -v * 0.5, vy: rand(-80, -20), max: 0.3, size: rand(2, 4), color: '#e6f6ff', shape: 'star' });
    }
    if (run.sled && !run.rocket) {
      run.sledT -= dt;
      if (Math.random() < 0.6) spawnParticle({ x: BX - 30, y: GROUND - 4, vx: -v * 0.4 - 80, vy: rand(-120, -40), max: 0.35, size: rand(3, 6), color: '#ffffff', g: 400 });
      if (run.sledT <= 0) { run.sled = false; popup(BX, b.y - 70, 'Санки всё!', '#d6f0ff', 20); chips(BX, GROUND - 8, 8); }
    }
    if (run.gum && !run.rocket) {
      run.gumT -= dt;
      if (run.gumT <= 0) {
        run.gum = false;
        popup(BX, b.y - 70, 'Пузырь лопнул!', '#ff9ad5', 20);
        sfx.crack();
        for (let i = 0; i < 10; i++) spawnParticle({ x: BX + 30, y: b.y - 36, vx: rand(-200, 200), vy: rand(-200, 100), max: 0.4, size: rand(3, 6), color: '#ff8fc8', g: 500 });
      }
    }
    if (run.flippers) {
      run.flipT -= dt;
      if (run.flipT <= 0) { run.flippers = false; popup(BX, b.y - 70, 'Ласты сняты', '#9fe6ff', 20); }
    }
    if (onCurrent && Math.random() < dt * 14) {
      spawnParticle({ x: BX + rand(-20, 30), y: GROUND - rand(4, 30), vx: -v * 0.9, vy: rand(-20, 20), max: 0.4, size: rand(2, 4), color: 'rgba(200,240,255,0.9)', shape: 'ring' });
    }
    if (run.bear && !run.rocket) {
      run.bearT -= dt;
      if (run.bearT <= 0 && b.onGround) { run.bear = false; run.bearPit = null; popup(BX, b.y - 70, 'Мишка устал, дальше сам!', '#ffb020', 20); }
    }
    if (b.spin > 0) b.spin = Math.max(0, b.spin - dt / 0.45);
    b.squash += (0 - b.squash) * Math.min(1, dt * 12);

    collectCoins(dt);
  }

  function updateRocket(dt) {
    const b = beaver;
    run.rocketT -= dt;
    b.y += (ROCKET_Y + Math.sin(clock * 7) * 5 - b.y) * Math.min(1, dt * 6);
    b.vy = 0; b.onGround = false; b.jumps = maxJumps(); b.spin = 0;
    if (Math.random() < 0.8) {
      spawnParticle({ x: BX - 46, y: b.y + 10 + rand(-4, 4), vx: rand(-500, -300), vy: rand(-40, 40), max: rand(0.15, 0.3), size: rand(5, 9), color: Math.random() < 0.5 ? '#ffb020' : '#ff5a1f' });
    }
    if (run.rocketT <= 0 && safeToLand()) {
      run.rocket = false;
      b.inv = 1.2; b.vy = -200; b.jumps = 1;
      puff(BX, b.y + 10);
      popup(BX, b.y - 70, 'Ракета улетела!', '#ffcf8a', 20);
    }
  }

  function updateWalking(dt) {
    const b = beaver;
    const prevY = b.y;
    b.vy += GRAVITY * dt * (run.gum ? (b.vy < 0 ? GUM_G_UP : GUM_G_DOWN) : 1) * (zone === 'water' ? WATER_G : 1);
    b.y += b.vy * dt;
    if (b.y < CEIL_Y && b.vy < 0) { b.y = CEIL_Y; b.vy = 0; }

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
    const overPit = !run.stilts && !run.snowball && pits.some((p) => BX > p.x + 8 && BX < p.x + p.w - 8);
    // платформы пропускают снизу и держат сверху (только когда падаешь на них)
    const plat = run.stilts || b.vy < 0 ? null :
      platforms.find((p) => BX + 14 > p.x && BX - 14 < p.x + p.w && prevY <= p.y + 1 && b.y >= p.y);
    if (plat) {
      if (!b.onGround) { b.squash = 0.3; dust(BX, plat.y, 4); }
      b.y = plat.y; b.vy = 0; b.onGround = true; b.jumps = 0; b.plat = plat;
      if (b.buffer > 0) { b.buffer = 0; doJump(); }
    } else if (!overPit && b.vy >= 0 && b.y >= floor && prevY <= floor + 1) {
      if (!b.onGround) { b.squash = 0.3; dust(BX, GROUND, 5); }
      b.y = floor; b.vy = 0; b.onGround = true; b.jumps = 0; b.plat = null;
      if (b.buffer > 0) { b.buffer = 0; doJump(); }
    } else {
      if (b.onGround) { b.onGround = false; b.coyote = 0.08; } // сошёл с края
      b.plat = null;
      b.coyote = Math.max(0, b.coyote - dt);
      if (b.coyote === 0 && b.jumps === 0) b.jumps = 1;
    }

    // желейный батут: наступил — улетел вверх
    if (b.onGround && !b.plat && !run.stilts) {
      const j = jellies.find((jj) => BX > jj.x + 6 && BX < jj.x + jj.w - 6);
      if (j) {
        j.sq = 1;
        b.vy = -JELLY_V; b.onGround = false; b.jumps = 1; b.spin = 1; b.squash = -0.3;
        sfx.boing();
        for (let i = 0; i < 8; i++) spawnParticle({ x: BX + rand(-30, 30), y: GROUND - 6, vx: rand(-120, 120), vy: rand(-260, -80), max: 0.45, size: rand(4, 7), color: '#ff7ac0', g: 900 });
      }
    }
    // пузырьковый фонтан: пока бобёр в струе — его тянет вверх
    if (!run.stilts) {
      const vt = vents.find((p) => BX > p.x + 4 && BX < p.x + p.w - 4);
      if (vt && !vt.used && b.y > GROUND - 330) { // один толчок за проход
        vt.used = true;
        sfx.bubble();
        b.vy = Math.min(b.vy, -VENT_V);
        b.onGround = false; b.plat = null; b.coyote = 0;
        if (b.jumps === 0) b.jumps = 1;
      }
    }
    if (run.bear && !run.stilts) bearAutopilot();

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
          if (rectsHit(hb, { x: o.x + 5, y: obstTop(o) + 5, w: o.w - 10, h: o.h - 5 })) {
            if (run.sled) { smashObstacle(o); continue; }
            die('hit', o);
            return;
          }
        }
      }
    }
  }

  // Мармеладный мишка: сам прыгает перед препятствиями и ямами
  function bearAutopilot() {
    const b = beaver, v = worldV;
    if (b.onGround && b.plat) {
      // на платформе: у края прыгаем дальше — к следующей платформе или через то, что внизу
      if (b.plat.x + b.plat.w - BX < v * 0.06 + 12) doJump();
      return;
    }
    if (b.onGround) {
      run.bearPit = null;
      const ob = obstacles.find((o) => { const d = o.x + 5 - (BX + 19); return !o.float && d > 0 && d < v * 0.13 + 12; });
      if (ob) { doJump(); return; }
      const pit = pits.find((p) => { const d = p.x + 8 - BX; return d > 0 && d < v * 0.035 + 14; });
      if (pit && !run.snowball) { run.bearPit = pit; doJump(); }
    } else if (b.vy > 0 && b.jumps < maxJumps()) {
      // снижаемся, а впереди препятствие (например, со жвачкой летим дольше) — прыгаем ещё раз
      const danger = obstacles.find((o) => {
        const d = o.x + 5 - (BX + 19);
        return !o.float && d > -o.w && d < v * 0.12 + 10 && b.y > GROUND - o.h - 30;
      });
      if (danger) { doJump(); return; }
      // приземлимся в яму (с земли через широкую яму или спрыгнув с платформы) — прыгаем ещё раз
      if (!run.snowball && b.y > GROUND - 170) {
        const tLand = (GROUND - b.y) / Math.max(1, b.vy);
        const lx = BX + v * tLand;
        const below = platforms.some((p) => lx > p.x && lx < p.x + p.w && p.y > b.y);
        if (!below && pits.some((p) => lx > p.x - 10 && lx < p.x + p.w + 10 && BX < p.x + p.w - 8)) doJump();
      }
    }
  }

  function smashObstacle(o) {
    obstacles = obstacles.filter((x) => x !== o);
    for (let i = 0; i < 14; i++) {
      spawnParticle({ x: o.x + o.w / 2 + rand(-10, 10), y: GROUND - o.h / 2 + rand(-10, 10), vx: rand(-60, 360), vy: rand(-380, -120), max: rand(0.4, 0.7), size: rand(4, 8), color: zone === 'candy' ? GUMMY_COLORS[i % GUMMY_COLORS.length] : Math.random() < 0.5 ? '#ffffff' : '#bfe3ff', g: 1000 });
    }
    sfx.smash();
    shake = 0.12;
  }

  // Дельфин: бобёр едет на нём волнами над трассой, ничего не задевает
  function updateDolphin(dt) {
    const b = beaver;
    run.dolphinT -= dt;
    const ty = GROUND - 150 + Math.sin(clock * 3.2) * 95;
    b.y += (ty - b.y) * Math.min(1, dt * 5);
    b.vy = 0; b.onGround = false; b.plat = null; b.jumps = maxJumps(); b.spin = 0;
    if (Math.random() < dt * 25) spawnParticle({ x: BX - 50, y: b.y + 24 + rand(-6, 6), vx: rand(-300, -180), vy: rand(-60, 20), max: rand(0.4, 0.7), size: rand(3, 6), color: 'rgba(210,240,255,0.9)', shape: 'ring' });
    if (run.dolphinT <= 0 && safeToLand()) {
      run.dolphin = false;
      b.inv = 1.2; b.vy = -250; b.jumps = 1;
      popup(BX, b.y - 70, 'Дельфин уплыл!', '#9fe6ff', 20);
    }
  }

  // Пляж: препятствия заканчиваются, земля становится песком, впереди море
  function startBeach() {
    shore = { x: BX + BEACH_M * PX_PER_METER, dive: false, splash: false, fade: 0, wT: 0.3 };
    const sx = shore.x;
    obstacles = obstacles.filter((o) => o.x + o.w < sx - SAND_W + 80);
    pits = pits.filter((p) => p.x + p.w < sx - SAND_W);
    platforms = platforms.filter((p) => p.x + p.w < sx - SAND_W);
    coins = coins.filter((c) => c.x < sx - SAND_W);
    jellies = jellies.filter((j) => j.x + j.w < sx - SAND_W);
    caramels = caramels.filter((c) => c.x + c.w < sx - SAND_W);
    nextSpawn = 400;
    coinArc(sx - 420, 5, 42, GROUND - 40, 70);
    // жемчужины по пути в воду
    for (let i = 0; i < 3; i++) { const x = sx + 90 + i * 90; addCoin(x, GROUND + (x - sx) * SLOPE - 34, 'pearl'); }
    banner = { str: '🏖 Впереди море! 🏖', t: 0 };
  }

  // Бобёр дошёл до воды: дальше сам идёт вниз по песку
  function startDive() {
    const b = beaver;
    shore.dive = true;
    if (run.rocket || run.dolphin || run.stilts || !b.onGround || b.plat) b.onGround = false;
    run.rocket = false; run.dolphin = false; run.stilts = false;
    b.plat = null; b.buffer = 0;
  }

  function updateDive(dt, v) {
    const b = beaver;
    const target = GROUND + Math.max(0, (BX - shore.x) * SLOPE);
    if (!b.onGround) { // ещё в воздухе (прыжок, ракета, дельфин) — сначала приземлимся на песок
      b.vy += GRAVITY * dt;
      b.y += b.vy * dt;
      if (b.y >= target) { b.y = target; b.vy = 0; b.onGround = true; b.squash = 0.3; }
    } else { b.y = target; b.vy = 0; }
    b.jumps = 0; b.spin = Math.max(0, b.spin - dt / 0.45);
    b.squash += (0 - b.squash) * Math.min(1, dt * 12);
    b.runT += dt * v / 40;
    camDY += (Math.max(0, b.y - GROUND) - camDY) * Math.min(1, dt * 6);
    if (!shore.splash && b.y > SEA_Y + 14) {
      shore.splash = true;
      sfx.splash();
      shake = 0.1;
      for (let i = 0; i < 22; i++) spawnParticle({ x: BX + rand(-26, 30), y: SEA_Y, vx: rand(-200, 160), vy: rand(-520, -220), max: rand(0.5, 0.9), size: rand(3, 7), color: i % 3 ? 'rgba(200,240,255,0.95)' : '#ffffff', g: 1100 });
    }
    if (b.y > SEA_Y + 30 && Math.random() < dt * 9) {
      spawnParticle({ x: BX + 22 + rand(-4, 4), y: b.y - 44, vx: -v * 0.4 + rand(-15, 15), vy: rand(-120, -60), max: rand(0.6, 1), size: rand(3, 6), color: 'rgba(210,240,255,0.9)', shape: 'ring' });
      if (Math.random() < 0.15) sfx.glug();
    }
    collectCoins(dt);
    if (b.y - GROUND > 240) {
      shore.fade = Math.min(1, shore.fade + dt / 0.5);
      diveFade = shore.fade;
      if (shore.fade >= 1) finishDive();
    }
  }

  function finishDive() {
    shore = null; camDY = 0; diveFade = 1;
    enterWater();
    zoneBlend = 1; candyBlend = 1; waterBlend = 1;
    obstacles = []; pits = []; platforms = []; coins = []; jellies = []; caramels = []; vents = []; currents = []; ices = []; particles = [];
    nextSpawn = 350;
    Object.assign(beaver, { y: floorY(), vy: 0, onGround: true, jumps: 0, coyote: 0, plat: null, spin: 0, squash: 0 });
    beaver.inv = Math.max(beaver.inv, 1);
    for (let i = 0; i < 12; i++) spawnParticle({ x: BX + rand(-30, 30), y: GROUND - rand(10, 80), vx: -worldV * 0.3, vy: rand(-160, -60), max: rand(0.8, 1.4), size: rand(3, 8), color: 'rgba(210,240,255,0.9)', shape: 'ring' });
  }

  function enterWater() {
    zone = 'water';
    run.enteredWater = true;
    time = 0; // скорость снова начинается с медленной
    jellies = []; caramels = [];
    banner = { str: '🌊 Подводный мир! 🌊', t: 0 };
    sfx.water();
    if (!save.water) { save.water = true; popup(BX + 160, 150, 'Открыт водный магазин!', '#9fe6ff', 22); }
    writeSave();
  }

  function enterCandy() {
    zone = 'candy';
    run.enteredCandy = true;
    time = 0; // скорость снова начинается с медленной
    ices = [];
    banner = { str: '🍭 Конфетная страна! 🍭', t: 0 };
    sfx.candy();
    if (!save.candy) { save.candy = true; popup(BX + 160, 150, 'Открыт конфетный магазин!', '#ffb3e0', 22); }
    writeSave();
  }

  function enterWinter() {
    zone = 'winter';
    run.enteredWinter = true;
    time = 0; // скорость и сложность в зиме начинаются заново
    banner = { str: '❄ Зима! ❄', t: 0 };
    sfx.winter();
    if (!save.winter) { save.winter = true; popup(BX + 160, 150, 'Открыт зимний магазин!', '#d6f0ff', 22); }
    writeSave();
  }

  // Снегопад: летит в экранных координатах
  function updateSnow(dt) {
    if (zone === 'summer') return;
    const wind = state === 'play' ? speed * 0.25 : 40;
    for (const f of snow) {
      f.y += f.s * dt;
      f.x -= (wind * (f.r / 3) + 10) * dt - Math.sin(clock * 1.5 + f.ph) * 12 * dt;
      if (f.y > SH) { f.y = -5; f.x = Math.random() * SW * 1.2; }
      if (f.x < -5) f.x += SW + 10;
    }
  }

  // Следы за бобром и блёстки золотого окраса
  function emitTrail(v, dt) {
    const b = beaver;
    trailT += dt;
    const backX = BX - 24;
    if (save.trail === 'rainbow') {
      const colors = ['#ff4d4d', '#ff9f1a', '#ffe14d', '#4fd65a', '#3fa2ff', '#9a5cff'];
      const w = Math.max(8, v * dt + 3);
      colors.forEach((c, i) => spawnParticle({ x: backX, y: b.y - 44 + i * 6, vx: -v, vy: 0, max: 0.45, w, h: 6, color: c }));
    } else if (save.trail === 'bubbles' && trailT > 0.07) {
      trailT = 0;
      spawnParticle({ x: backX, y: b.y - 30 + rand(-14, 14), vx: -v * 0.85, vy: rand(-70, -20), max: rand(0.6, 1), size: rand(4, 9), color: 'rgba(190,235,255,0.9)', shape: 'ring' });
    } else if (save.trail === 'stars' && trailT > 0.05) {
      trailT = 0;
      spawnParticle({ x: backX, y: b.y - 30 + rand(-18, 18), vx: -v * 0.8, vy: rand(-50, 50), max: rand(0.5, 0.8), size: rand(4, 7), color: Math.random() < 0.6 ? '#ffe066' : '#ffffff', shape: 'star' });
    }
    else if (save.trail === 'snowflakes' && trailT > 0.06) {
      trailT = 0;
      spawnParticle({ x: backX, y: b.y - 30 + rand(-20, 20), vx: -v * 0.8, vy: rand(-30, 40), max: rand(0.7, 1.1), size: rand(4, 7), color: '#ffffff', shape: 'flake', rot: rand(0, 6) });
    } else if (save.trail === 'aurora') {
      const colors = ['#5dffb0', '#3fe0c8', '#5aa8ff', '#b46cff'];
      const w = Math.max(8, v * dt + 3);
      const wave = Math.sin(clock * 5) * 5;
      colors.forEach((c, i) => spawnParticle({ x: backX, y: b.y - 42 + i * 8 + wave, vx: -v, vy: 0, max: 0.6, w, h: 8, color: c, alpha: 0.6 }));
    }
    else if (save.trail === 'fish' && trailT > 0.12) {
      trailT = 0;
      spawnParticle({ x: backX, y: b.y - 30 + rand(-22, 22), vx: -v * 0.7, vy: rand(-20, 20), max: rand(0.8, 1.2), size: rand(5, 8), color: Math.random() < 0.6 ? '#ff9a2f' : '#ffd23f', shape: 'fish', ph: rand(0, 6) });
    } else if (save.trail === 'pearls' && trailT > 0.06) {
      trailT = 0;
      spawnParticle({ x: backX, y: b.y - 30 + rand(-16, 16), vx: -v * 0.8, vy: rand(-40, 60), g: 200, max: rand(0.6, 0.9), size: rand(3, 5), color: '#ffffff', shape: 'pearl' });
    } else if (save.trail === 'sprinkles' && trailT > 0.03) {
      trailT = 0;
      spawnParticle({ x: backX, y: b.y - 30 + rand(-18, 18), vx: -v * 0.8 + rand(-40, 40), vy: rand(-60, 80), g: 300, max: rand(0.5, 0.8), w: 8, h: 3, rot: rand(0, 3.14), color: GUMMY_COLORS[Math.random() * GUMMY_COLORS.length | 0] });
    } else if (save.trail === 'hearts' && trailT > 0.08) {
      trailT = 0;
      spawnParticle({ x: backX, y: b.y - 34 + rand(-16, 16), vx: -v * 0.8, vy: rand(-70, -20), max: rand(0.7, 1), size: rand(5, 8), color: Math.random() < 0.6 ? '#ff4d7d' : '#ff9ad5', shape: 'heart' });
    }
    if (save.skin === 'strawberry' && Math.random() < dt * 6) { // семечки-блёстки
      spawnParticle({ x: BX + rand(-22, 22), y: b.y - rand(10, 60), vx: -v * 0.3, vy: rand(-20, 20), max: 0.4, size: 2.5, color: '#fff3b0' });
    }
    if (save.skin === 'frosty' && Math.random() < dt * 8) {
      spawnParticle({ x: BX + rand(-24, 24), y: b.y - rand(10, 60), vx: -v * 0.3, vy: rand(10, 40), max: 0.6, size: rand(3, 5), color: '#e6f6ff', shape: 'flake', rot: 0 });
    }
    if (save.skin === 'gold' && Math.random() < dt * 12) {
      spawnParticle({ x: BX + rand(-24, 24), y: b.y - rand(10, 60), vx: -v * 0.3, vy: rand(-30, 0), max: 0.5, size: rand(3, 5), color: '#fff6c2', shape: 'star' });
    }
  }

  // монетки: на ходулях — весь столб от головы до земли, на ракете — всё под бобром
  function collectCoins(dt) {
    const b = beaver;
    const top = b.y - 62;
    const bottom = run.rocket ? GROUND : b.y + (run.stilts ? STILT_H : run.dolphin ? 40 : 0);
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
        const val = (c.gem ? 5 : 1) * (run.double ? 2 : 1);
        runCoins += val;
        sfx.coin();
        if (c.gem) tone(1760, 0.2, 'sine', 0.06, null, 0.1);
        sparkle(c.x, c.y);
        const col = c.gem === 'crystal' ? '#9fe6ff' : c.gem === 'candy' ? '#ff9ad5' : c.gem === 'pearl' ? '#f4f8ff' : '#ffe066';
        popup(c.x, c.y, '+' + val, col, c.gem ? 26 : 20);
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
  function starPath(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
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
  // Рисует картинку фона бесконечной лентой (каждый второй тайл зеркальный, чтобы шов был незаметен)
  // baseH — высота, при которой земля на картинке совпадает с линией земли игры.
  // На вертикальном экране картинка растягивается вверх до края экрана, земля остаётся на месте.
  function drawBgImage(img, baseH) {
    const top = Math.min(0, VT);
    const height = (GROUND - top) * baseH / GROUND;
    const tw = Math.round(img.width * (height / img.height));
    const off = bgX % (tw * 2);
    ctx.imageSmoothingEnabled = false;
    for (let i = 0, x = -off; x < VR; i++, x += tw) {
      const xi = Math.floor(x);
      if (i % 2 === 0) {
        ctx.drawImage(img, xi, top, tw + 1, height);
      } else {
        ctx.save();
        ctx.translate(xi + tw + 1, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, top, tw + 1, height);
        ctx.restore();
      }
    }
    ctx.imageSmoothingEnabled = true;
  }

  function fillView() { ctx.fillRect(VL - 20, VT - 20, VR - VL + 40, VB - VT + 40); }

  function drawBackground() {
    ctx.fillStyle = '#10201a';
    fillView();
    if (zoneBlend < 1 && bgReady) drawBgImage(bg, H);
    if (zoneBlend > 0 && candyBlend < 1 && bgWinterReady) {
      ctx.globalAlpha = zoneBlend;
      drawBgImage(bgWinter, 565);
      ctx.globalAlpha = 1;
    }
    if (candyBlend > 0 && waterBlend < 1 && bgCandyReady) {
      ctx.globalAlpha = candyBlend;
      drawBgImage(bgCandy, 552); // глазурь на картинке совпадает с линией земли
      ctx.globalAlpha = 1;
    }
    // затемнение, чтобы фон ушёл назад, а бобёр и монетки читались (конфетный фон яркий — темним сильнее)
    if (waterBlend > 0 && bgWaterReady) {
      ctx.globalAlpha = waterBlend;
      drawBgImage(bgWater, 540); // песчаное дно на картинке совпадает с линией земли
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = `rgba(6, 16, 12, ${0.38 + 0.08 * candyBlend * (1 - waterBlend) - 0.06 * waterBlend})`;
    fillView();
    if (waterBlend > 0) { // под водой всё чуть синее
      ctx.fillStyle = `rgba(10, 60, 120, ${0.14 * waterBlend})`;
      fillView();
    }
    const cold = zoneBlend * (1 - candyBlend);
    if (cold > 0) { // зимой чуть холоднее
      ctx.fillStyle = `rgba(20, 40, 80, ${0.12 * cold})`;
      fillView();
    }
  }

  const GROUND_THEME = {
    summer: { dirt: '#3a2617', dark: '#2b1b0f', light: '#4b321e', grass: '#3f8a24', top: '#7cc63b', tuft: '#9be05a' },
    winter: { dirt: '#262b40', dark: '#1c2033', light: '#353d5a', grass: '#c3d4ea', top: '#ffffff', tuft: '#ffffff' },
    water: { dirt: '#5b5136', dark: '#463e28', light: '#7a6d48', grass: '#b8a26a', top: '#e3d3a0', tuft: '#4fb53a' },
    candy: { dirt: '#5b3420', dark: '#3f2214', light: '#7a4a2e', grass: '#f27fbc', top: '#ffc8e6', tuft: '#ffffff', candy: true },
  };

  function groundSegment(x1, x2, th) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x1, GROUND - 8, x2 - x1, VB - GROUND + 8);
    ctx.clip();
    ctx.fillStyle = th.dirt;
    ctx.fillRect(x1, GROUND, x2 - x1, VB - GROUND);
    const off = groundX % 64;
    // шоколадная плитка вместо камешков
    if (th.candy) {
      ctx.strokeStyle = th.dark; ctx.lineWidth = 3;
      for (let row = 0, gy = GROUND + 22; gy < VB; row++, gy += 30) {
        ctx.beginPath(); ctx.moveTo(x1, gy); ctx.lineTo(x2, gy); ctx.stroke();
        const sh = row % 2 ? 24 : 0;
        for (let gx = -off - sh; gx < W + 64; gx += 48) {
          ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + 30); ctx.stroke();
          ctx.fillStyle = th.light; ctx.fillRect(gx + 4, gy + 4, 18, 3);
        }
      }
    }
    // камешки в земле; на вертикальном экране земли больше — повторяем узор вниз
    for (let row = 0, gy = GROUND; !th.candy && gy < VB; row++, gy += 80) {
      const sh = row % 2 ? 32 : 0;
      for (let gx = -off - sh; gx < W + 64; gx += 64) {
        ctx.fillStyle = th.dark;
        ctx.fillRect(gx + 6, gy + 30, 14, 8);
        ctx.fillRect(gx + 38, gy + 52, 10, 8);
        ctx.fillRect(gx + 20, gy + 70, 16, 6);
        ctx.fillStyle = th.light;
        ctx.fillRect(gx + 44, gy + 26, 8, 6);
        ctx.fillRect(gx + 12, gy + 50, 6, 6);
      }
    }
    if (VB > H) { // глубже — земля темнеет
      const g = ctx.createLinearGradient(0, H - 20, 0, VB);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = g;
      ctx.fillRect(x1, H - 20, x2 - x1, VB - H + 20);
    }
    ctx.fillStyle = th.grass;
    ctx.fillRect(x1, GROUND - 4, x2 - x1, 18);
    ctx.fillStyle = th.top;
    ctx.fillRect(x1, GROUND - 4, x2 - x1, 6);
    for (let gx = -off; gx < W + 64; gx += 32) {
      ctx.fillStyle = th.grass;
      if (th.candy) { // потёки глазури и посыпка
        rrect(gx + 4, GROUND + 10, 9, 16, 4.5); ctx.fill();
        rrect(gx + 20, GROUND + 10, 7, 9, 3.5); ctx.fill();
        const k = Math.floor((gx + off) / 32 + 1000);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = GUMMY_COLORS[(k * 3 + i) % GUMMY_COLORS.length];
          ctx.fillRect(gx + 3 + i * 10, GROUND + 1 + ((k + i) % 3) * 3, 5, 2);
        }
        continue;
      }
      ctx.fillRect(gx + 4, GROUND + 14, 8, 6);
      ctx.fillRect(gx + 20, GROUND + 14, 4, 10);
      ctx.fillStyle = th.tuft;
      ctx.fillRect(gx + 10, GROUND - 8, 4, 4);
    }
    ctx.restore();
  }

  function drawGroundTheme(th, winter, candy = false, water = false) {
    const holes = pits.filter((p) => p.x < VR && p.x + p.w > VL).sort((a, b) => a.x - b.x);
    for (const p of holes) {
      const g = ctx.createLinearGradient(0, GROUND, 0, VB);
      g.addColorStop(0, water ? '#0d3456' : candy ? '#6e3a1c' : winter ? '#123052' : '#120c07');
      g.addColorStop(1, water ? '#010812' : candy ? '#1e0d05' : winter ? '#02060c' : '#000');
      ctx.fillStyle = g;
      ctx.fillRect(p.x, GROUND, p.w, VB - GROUND);
      if (water) { // расщелина: из глубины поднимаются пузырьки
        ctx.strokeStyle = 'rgba(190, 230, 255, 0.5)'; ctx.lineWidth = 1.5;
        for (let k = 0; k < 4; k++) {
          const by = GROUND + 90 - ((clock * 50 + k * 31) % 90);
          ctx.beginPath(); ctx.arc(p.x + 18 + ((k * 37) % Math.max(1, p.w - 36)), by, 2 + k % 3, 0, Math.PI * 2); ctx.stroke();
        }
        continue;
      }
      if (candy) { // шоколадная река: волны и блики
        ctx.fillStyle = '#8a4a24';
        ctx.fillRect(p.x, GROUND + 10, p.w, 8);
        ctx.fillStyle = 'rgba(255, 220, 190, 0.35)';
        for (let k = 0; k < 3; k++) ctx.fillRect(p.x + 12 + ((clock * 40 + k * 53) % Math.max(1, p.w - 40)), GROUND + 12 + k * 12, 20, 3);
        continue;
      }
      if (winter) { // полынья: блики на воде
        ctx.fillStyle = 'rgba(160, 210, 255, 0.35)';
        for (let k = 0; k < 3; k++) ctx.fillRect(p.x + 14 + ((clock * 30 + k * 47) % Math.max(1, p.w - 40)), GROUND + 12 + k * 14, 18, 2);
      }
    }
    let x = 0;
    for (const p of holes) {
      if (p.x > x) groundSegment(x, p.x, th);
      x = Math.max(x, p.x + p.w);
    }
    if (x < VR) groundSegment(x, VR, th);
  }

  function drawGround() {
    if (zoneBlend < 1) drawGroundTheme(GROUND_THEME.summer, false);
    if (zoneBlend > 0 && candyBlend < 1) {
      ctx.globalAlpha = zoneBlend;
      drawGroundTheme(GROUND_THEME.winter, true);
      ctx.globalAlpha = 1;
    }
    if (candyBlend > 0 && waterBlend < 1) {
      ctx.globalAlpha = candyBlend;
      drawGroundTheme(GROUND_THEME.candy, false, true);
      ctx.globalAlpha = 1;
    }
    if (waterBlend > 0) {
      ctx.globalAlpha = waterBlend;
      drawGroundTheme(GROUND_THEME.water, false, false, true);
      ctx.globalAlpha = 1;
    }
    // снежок: ямы засыпаны снегом
    if (run.snowball && state !== 'menu' && state !== 'shop') {
      for (const p of pits) {
        if (p.x > W || p.x + p.w < 0) continue;
        groundSegment(p.x, p.x + p.w, GROUND_THEME.winter);
        ctx.strokeStyle = 'rgba(120, 170, 220, 0.7)'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x + 10, GROUND + 2); ctx.lineTo(p.x + p.w * 0.4, GROUND + 8); ctx.lineTo(p.x + p.w * 0.6, GROUND + 1);
        ctx.lineTo(p.x + p.w - 10, GROUND + 6);
        ctx.stroke();
      }
    }
    // лёд
    for (const i of ices) {
      if (i.x > W || i.x + i.w < 0) continue;
      ctx.fillStyle = 'rgba(175, 225, 255, 0.95)';
      rrect(i.x, GROUND - 6, i.w, 12, 5); ctx.fill();
      ctx.strokeStyle = '#6fb4e6'; ctx.lineWidth = 2;
      rrect(i.x, GROUND - 6, i.w, 12, 5); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let gx = 16; gx < i.w - 20; gx += 58) ctx.fillRect(i.x + gx, GROUND - 3, 14, 2);
    }
  }

  // ---------- Пляж и море ----------
  const BEACH = { dirt: '#c9a464', dark: '#a9844a', light: '#e2c88e', grass: '#e0c78a', top: '#f6e6b4', tuft: '#e0c78a' };
  function drawBeach() {
    const sx = shore.x, sandL = sx - SAND_W;
    if (sandL > VR + 20) return;
    // песок поверх конфетной земли, с мягким неровным краем
    groundSegment(Math.max(VL - 20, sandL), Math.min(sx, VR + 20), BEACH);
    ctx.fillStyle = BEACH.top;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(sandL + 6 - i * 16, GROUND - 1, 14 - i * 2, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    // спуск в воду: сначала морская глубина за ним
    const far = Math.max(VR + 60, sx + 60);
    const deep = ctx.createLinearGradient(0, SEA_Y, 0, SEA_Y + 420);
    deep.addColorStop(0, '#3a9fd8'); deep.addColorStop(1, '#0c3a6a');
    ctx.fillStyle = deep;
    ctx.fillRect(sx, SEA_Y, far - sx, VB + 60 - SEA_Y);
    ctx.fillStyle = BEACH.dirt;
    ctx.beginPath();
    ctx.moveTo(sx, GROUND - 4); ctx.lineTo(far, GROUND - 4 + (far - sx) * SLOPE);
    ctx.lineTo(far, VB + 60); ctx.lineTo(sx, VB + 60); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = BEACH.top; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(sx - 2, GROUND - 1); ctx.lineTo(far, GROUND - 1 + (far - sx) * SLOPE); ctx.stroke();
    // мокрый песок у кромки и набегающая волна
    const sw = 0.5 + 0.5 * Math.sin(clock * 1.6);
    ctx.fillStyle = 'rgba(140, 110, 60, 0.45)';
    rrect(sx - 90, GROUND - 4, 100, 6, 3); ctx.fill();
    ctx.fillStyle = 'rgba(235, 250, 255, 0.85)';
    rrect(sx - 20 - sw * 70, GROUND - 5, 30 + sw * 70, 5, 2.5); ctx.fill();
    // зонтик, ракушки и морская звезда
    const ux = sx - 380;
    if (ux > VL - 80 && ux < VR + 80) {
      stick(ux, GROUND - 2, ux + 8, GROUND - 120, 5, '#8a5a2e');
      ctx.save(); ctx.translate(ux + 8, GROUND - 118); ctx.rotate(0.12);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5a6e';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 62, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = OUT; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI, Math.PI * 2); ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
    const stx = sx - 170;
    if (stx > VL - 30 && stx < VR + 30) {
      ctx.save(); ctx.translate(stx, GROUND - 4); ctx.rotate(0.3);
      ctx.fillStyle = '#ff8a3d'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 13, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.6); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    for (const [ox, c] of [[-560, '#ffd1dc'], [-260, '#fff1c9'], [-120, '#ffd1dc']]) {
      const x = sx + ox;
      if (x < VL - 20 || x > VR + 20) continue;
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, GROUND - 1, 7, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b8876a'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // далёкое море на горизонте
    const hx = sx + 30;
    if (hx < VR) {
      const g = ctx.createLinearGradient(hx, 0, hx + 220, 0);
      g.addColorStop(0, 'rgba(90, 190, 240, 0)'); g.addColorStop(1, 'rgba(90, 190, 240, 0.85)');
      ctx.fillStyle = g; ctx.fillRect(hx, GROUND - 34, VR - hx + 40, 34 + (SEA_Y - GROUND));
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 8; i++) {
        const x = hx + 120 + ((i * 97 + clock * 30) % Math.max(100, VR - hx));
        ctx.fillRect(x, GROUND - 30 + (i % 4) * 7, 10 + (i % 3) * 6, 2);
      }
    }
  }

  // вода поверх бобра: он уходит под воду
  function drawSeaFront() {
    const sx = shore.x;
    const x0 = sx + (SEA_Y - GROUND + 4) / SLOPE;
    if (x0 > VR + 20) return;
    const far = VR + 60, bot = VB + 60;
    const surf = (x) => SEA_Y + Math.sin(x * 0.035 + clock * 3) * 3;
    const g = ctx.createLinearGradient(0, SEA_Y, 0, SEA_Y + 380);
    g.addColorStop(0, 'rgba(80, 180, 235, 0.5)');
    g.addColorStop(1, 'rgba(14, 70, 130, 0.82)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, surf(x0));
    for (let x = x0; x <= far; x += 12) ctx.lineTo(x, surf(x));
    ctx.lineTo(far, bot);
    ctx.lineTo(sx + (bot - GROUND + 4) / SLOPE, bot);
    ctx.closePath(); ctx.fill();
    // пена на гребнях
    ctx.strokeStyle = 'rgba(240, 252, 255, 0.9)'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = x0; x <= far; x += 12) { if (x === x0) ctx.moveTo(x, surf(x)); else ctx.lineTo(x, surf(x)); }
    ctx.stroke();
    // блики под водой
    ctx.fillStyle = 'rgba(200, 240, 255, 0.25)';
    for (let i = 0; i < 6; i++) {
      const x = x0 + 40 + ((i * 131 + clock * 25) % Math.max(60, far - x0));
      ctx.fillRect(x, SEA_Y + 20 + (i % 3) * 26, 26, 3);
    }
  }

  // подводные течения и пузырьковые фонтаны
  function drawWaterFloor() {
    for (const c of currents) {
      if (c.x > VR || c.x + c.w < VL) continue;
      ctx.fillStyle = 'rgba(120, 210, 255, 0.35)';
      rrect(c.x, GROUND - 26, c.w, 22, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(220, 245, 255, 0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      const off = (clock * 160) % 40;
      ctx.save(); ctx.beginPath(); ctx.rect(c.x + 6, GROUND - 30, c.w - 12, 30); ctx.clip();
      for (let x = c.x - 40 + (40 - off); x < c.x + c.w; x += 40) { // стрелки «влево» — течение несёт вперёд
        ctx.beginPath(); ctx.moveTo(x + 8, GROUND - 22); ctx.lineTo(x, GROUND - 15); ctx.lineTo(x + 8, GROUND - 8); ctx.stroke();
      }
      ctx.restore(); ctx.lineCap = 'butt';
    }
    for (const vt of vents) {
      if (vt.x > VR || vt.x + vt.w < VL) continue;
      const cx = vt.x + vt.w / 2;
      // светлая струя
      const g = ctx.createLinearGradient(0, GROUND, 0, GROUND - 320);
      g.addColorStop(0, 'rgba(190, 235, 255, 0.35)'); g.addColorStop(1, 'rgba(190, 235, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(vt.x + 6, GROUND - 320, vt.w - 12, 320);
      // каменное жерло
      ctx.strokeStyle = '#2e2a1c'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(vt.x - 4, GROUND + 2); ctx.lineTo(vt.x + 8, GROUND - 16); ctx.lineTo(vt.x + vt.w - 8, GROUND - 16); ctx.lineTo(vt.x + vt.w + 4, GROUND + 2);
      ctx.closePath(); ctx.fillStyle = '#7a6d48'; ctx.fill(); ctx.stroke();
      ell(cx, GROUND - 16, vt.w / 2 - 10, 4, '#1c2a3a', false);
      text('↑', cx, GROUND - 40 - Math.abs(Math.sin(clock * 4)) * 8, 22, '#d6f3ff', 'center', '#1d4f7a');
    }
  }

  // карамель и желейные батуты лежат на земле
  function drawCandyFloor() {
    for (const c of caramels) {
      if (c.x > VR || c.x + c.w < VL) continue;
      ctx.fillStyle = '#d98a1e';
      rrect(c.x, GROUND - 6, c.w, 14, 6); ctx.fill();
      ctx.strokeStyle = '#8a4f0e'; ctx.lineWidth = 2;
      rrect(c.x, GROUND - 6, c.w, 14, 6); ctx.stroke();
      ctx.fillStyle = '#d98a1e';
      for (let gx = 18; gx < c.w - 14; gx += 44) { rrect(c.x + gx, GROUND + 4, 9, 12 + (gx % 3) * 4, 4.5); ctx.fill(); }
      ctx.fillStyle = 'rgba(255, 236, 180, 0.8)';
      for (let gx = 12; gx < c.w - 30; gx += 64) ctx.fillRect(c.x + gx, GROUND - 3, 18, 2);
    }
    for (const j of jellies) {
      if (j.x > VR || j.x + j.w < VL) continue;
      const sq = Math.sin(j.sq * Math.PI * 3) * j.sq; // пружинит после прыжка
      const h = 22 * (1 - sq * 0.5), w = j.w * (1 + sq * 0.12);
      const x = j.x + j.w / 2 - w / 2;
      ctx.strokeStyle = '#a3135e'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      rrect(x, GROUND - h, w, h + 4, [14, 14, 4, 4]);
      ctx.fillStyle = 'rgba(255, 90, 170, 0.9)'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      rrect(x + 10, GROUND - h + 4, w * 0.35, 4, 2); ctx.fill();
      text('↑', j.x + j.w / 2, GROUND - h - 14 - Math.abs(Math.sin(clock * 5)) * 6, 20, '#ffd1ea', 'center', '#a3135e');
    }
  }

  // Платформы второго яруса: летом доски, зимой льдины, в Конфетной стране вафли с глазурью
  function drawPlatforms() {
    for (const p of platforms) {
      if (p.x > VR || p.x + p.w < VL) continue;
      const x = p.x, y = p.y, w = p.w, h = PLAT_H;
      ctx.lineJoin = 'round';
      if (p.kind === 'winter') {
        // сосульки снизу
        ctx.fillStyle = '#bfe6ff';
        for (let ix = 10; ix < w - 10; ix += 22) {
          const len = 8 + ((p.seed + ix) % 5) * 3;
          ctx.beginPath(); ctx.moveTo(x + ix, y + h - 2); ctx.lineTo(x + ix + 5, y + h + len); ctx.lineTo(x + ix + 10, y + h - 2); ctx.fill();
        }
        ctx.strokeStyle = '#2f6a9a'; ctx.lineWidth = 3;
        rrect(x, y, w, h, 7); ctx.fillStyle = 'rgba(150, 215, 250, 0.95)'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x + 10, y + h - 7, w * 0.4, 2);
        // снежная шапка
        ctx.fillStyle = '#ffffff';
        rrect(x - 2, y - 4, w + 4, 9, 4.5); ctx.fill();
        ctx.strokeStyle = '#9cc0de'; ctx.lineWidth = 1.5; ctx.stroke();
      } else if (p.kind === 'water') {
        // водоросли свисают и колышутся
        ctx.strokeStyle = '#3f9a3a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let ix = 14; ix < w - 10; ix += 30) {
          const len = 14 + ((p.seed + ix) % 4) * 6, sw = Math.sin(clock * 2 + ix) * 4;
          ctx.beginPath(); ctx.moveTo(x + ix, y + h - 2); ctx.quadraticCurveTo(x + ix + sw, y + h + len / 2, x + ix - sw, y + h + len); ctx.stroke();
        }
        ctx.lineCap = 'butt';
        ctx.strokeStyle = '#2e2a1c'; ctx.lineWidth = 3;
        rrect(x, y, w, h, 8); ctx.fillStyle = '#8a7a52'; ctx.fill(); ctx.stroke();
        for (let ix = 10; ix < w - 10; ix += 22) ell(x + ix, y + 10 + ((p.seed + ix) % 2) * 2, 6, 3.5, '#a3925f', false);
        ctx.fillStyle = '#4fb53a'; ctx.fillRect(x + 4, y - 1, w - 8, 3);
        if (p.seed % 3 === 0) { // морская звезда
          ctx.fillStyle = '#ff9a2f'; starPath(x + w * 0.7, y - 3, 7); ctx.fill();
        }
      } else if (p.kind === 'candy') {
        ctx.strokeStyle = '#6b3a12'; ctx.lineWidth = 3;
        rrect(x, y, w, h, 5); ctx.fillStyle = '#e8b45e'; ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(140, 80, 20, 0.6)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let ix = 12; ix < w - 4; ix += 12) { ctx.moveTo(x + ix, y + 5); ctx.lineTo(x + ix, y + h - 2); }
        ctx.moveTo(x + 3, y + 11); ctx.lineTo(x + w - 3, y + 11);
        ctx.stroke();
        // глазурь с потёками и посыпкой
        ctx.fillStyle = '#f27fbc';
        rrect(x - 2, y - 4, w + 4, 9, 4.5); ctx.fill();
        for (let ix = 8; ix < w - 10; ix += 26) { rrect(x + ix, y + 2, 8, 6 + ((p.seed + ix) % 4) * 3, 4); ctx.fill(); }
        for (let ix = 6; ix < w - 8; ix += 11) {
          ctx.fillStyle = GUMMY_COLORS[(p.seed + ix) % GUMMY_COLORS.length];
          ctx.fillRect(x + ix, y - 2 + ((p.seed + ix) % 3) * 2, 4, 2);
        }
      } else {
        // деревянная доска на лианах
        ctx.strokeStyle = '#3f8a24'; ctx.lineWidth = 3;
        for (const lx of [x + 16, x + w - 16]) { ctx.beginPath(); ctx.moveTo(lx, y); ctx.lineTo(lx + 4, VT - 10); ctx.stroke(); }
        ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        rrect(x, y, w, h, 5); ctx.fillStyle = '#a86c38'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c08a4e'; ctx.fillRect(x + 4, y + 3, w - 8, 3);
        ctx.strokeStyle = 'rgba(59, 32, 16, 0.55)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let ix = 40 + (p.seed % 20); ix < w - 20; ix += 56) { ctx.moveTo(x + ix, y + 4); ctx.lineTo(x + ix, y + h - 3); }
        ctx.moveTo(x + 10, y + 11); ctx.lineTo(x + w * 0.45, y + 11);
        ctx.stroke();
        ell(x + 8, y + 9, 2, 2, '#5a3418', false); ell(x + w - 8, y + 9, 2, 2, '#5a3418', false);
        // листочки
        ctx.fillStyle = '#5fca45';
        for (const lx of [x + 10, x + w - 22]) { ell(lx + 6, y - 2, 7, 4, '#5fca45', false, -0.3); ell(lx + 14, y - 1, 5, 3, '#7cc63b', false, 0.4); }
      }
    }
  }

  // зимой — снег, в Конфетной стране — цветная посыпка
  function drawSnowfall() {
    const snowA = zoneBlend * (1 - candyBlend);
    if (snowA > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.8 * snowA;
      for (const f of snow) {
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (waterBlend > 0) { // пузырьки поднимаются со дна
      ctx.globalAlpha = 0.55 * waterBlend;
      ctx.strokeStyle = '#e6f6ff'; ctx.lineWidth = 1.5;
      for (const f of snow) {
        ctx.beginPath(); ctx.arc(f.x + Math.sin(clock * 2 + f.ph) * 4, SH - f.y, f.r * 1.6, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (candyBlend > 0 && waterBlend < 1) {
      ctx.globalAlpha = 0.85 * candyBlend * (1 - waterBlend);
      snow.forEach((f, i) => {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.ph + clock * (i % 2 ? 2 : -2));
        ctx.fillStyle = GUMMY_COLORS[i % GUMMY_COLORS.length];
        ctx.fillRect(-f.r * 2, -f.r * 0.6, f.r * 4, f.r * 1.2);
        ctx.restore();
      });
    }
    ctx.globalAlpha = 1;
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

  function drawDrift(o) {
    const x = o.x, w = o.w, h = o.h;
    ctx.lineWidth = 3; ctx.strokeStyle = '#3b4a6b'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 4, GROUND + 2);
    ctx.quadraticCurveTo(x + 6, GROUND - h * 0.9, x + w * 0.38, GROUND - h);
    ctx.quadraticCurveTo(x + w * 0.62, GROUND - h * 1.08, x + w * 0.78, GROUND - h * 0.7);
    ctx.quadraticCurveTo(x + w + 4, GROUND - h * 0.45, x + w + 6, GROUND + 2);
    ctx.closePath();
    ctx.fillStyle = '#f4f8fd'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9dbef';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, GROUND); ctx.quadraticCurveTo(x + w * 0.75, GROUND - h * 0.55, x + w + 2, GROUND);
    ctx.closePath(); ctx.fill();
  }

  function drawIceBlock(o) {
    const x = o.x, y = GROUND - o.h, w = o.w, h = o.h;
    ctx.lineWidth = 3; ctx.strokeStyle = '#2f6a9a'; ctx.lineJoin = 'round';
    rrect(x, y, w, h, 7);
    ctx.fillStyle = 'rgba(150, 215, 250, 0.92)'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 9, y + 12); ctx.lineTo(x + 9, y + h * 0.55); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 16, y + 9); ctx.lineTo(x + 26, y + 9); ctx.stroke();
    ctx.strokeStyle = 'rgba(47,106,154,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + w * 0.6, y + 6); ctx.lineTo(x + w * 0.45, y + h * 0.5); ctx.lineTo(x + w * 0.7, y + h - 8); ctx.stroke();
    ell(x + w / 2, y + 2, w / 2 - 3, 4, '#ffffff', false);
  }

  function drawSnowman(o) {
    const cx = o.x + o.w / 2;
    ctx.lineWidth = 3; ctx.strokeStyle = '#3b4a6b';
    // руки-веточки
    ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 14, GROUND - 52); ctx.lineTo(cx - 32, GROUND - 66); ctx.moveTo(cx - 26, GROUND - 61); ctx.lineTo(cx - 30, GROUND - 72);
    ctx.moveTo(cx + 14, GROUND - 52); ctx.lineTo(cx + 32, GROUND - 64);
    ctx.stroke();
    ctx.strokeStyle = '#3b4a6b';
    ell(cx, GROUND - 20, 24, 21, '#f4f8fd');
    ell(cx, GROUND - 55, 18, 16, '#f4f8fd');
    ell(cx, GROUND - 80, 13, 12, '#f4f8fd');
    // ведро
    ctx.beginPath();
    ctx.moveTo(cx - 10, GROUND - 89); ctx.lineTo(cx - 7, GROUND - 104); ctx.lineTo(cx + 7, GROUND - 104); ctx.lineTo(cx + 10, GROUND - 89);
    ctx.closePath(); ctx.fillStyle = '#c0283c'; ctx.fill(); ctx.stroke();
    // лицо: глаза и нос-морковка смотрит на бобра
    ell(cx - 6, GROUND - 83, 1.8, 1.8, '#1a1a1a', false);
    ell(cx + 3, GROUND - 83, 1.8, 1.8, '#1a1a1a', false);
    ctx.beginPath(); ctx.moveTo(cx - 2, GROUND - 79); ctx.lineTo(cx - 18, GROUND - 76); ctx.lineTo(cx - 2, GROUND - 75); ctx.closePath();
    ctx.fillStyle = '#ff8a1f'; ctx.fill();
    for (const yy of [-60, -51, -42]) ell(cx - 4, GROUND + yy, 1.8, 1.8, '#1a1a1a', false);
    ctx.lineWidth = 3;
  }

  // шоколадка в обёртке
  function drawChoco(o) {
    const x = o.x, y = GROUND - o.h, w = o.w, h = o.h;
    ctx.lineWidth = 3; ctx.strokeStyle = '#2a140a'; ctx.lineJoin = 'round';
    rrect(x, y, w, h, 5); ctx.fillStyle = '#6b3a1e'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7f4826';
    for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) {
      rrect(x + 6 + i * 18, y + 5 + k * 16, 14, 12, 2); ctx.fill();
    }
    // обёртка
    rrect(x + w * 0.5, y - 2, w * 0.5 + 2, h + 4, 4); ctx.fillStyle = '#d6263b'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(x + w * 0.5 + 2, y + h / 2 - 4, w * 0.5 - 2, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + w * 0.5 + 4, y + 3, 4, h - 6);
  }

  // мармеладный мишка; cx — центр, by — низ, s — масштаб
  function drawGummyBear(cx, by, s, color) {
    ctx.save();
    ctx.translate(cx, by);
    ctx.scale(s, s);
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(40, 10, 20, 0.75)'; ctx.lineJoin = 'round';
    ctx.globalAlpha *= 0.95;
    ell(-11, -6, 8, 6, color); ell(11, -6, 8, 6, color);          // лапы
    ell(0, -20, 17, 16, color);                                    // тело
    ell(-16, -26, 6, 9, color, true, 0.5); ell(16, -26, 6, 9, color, true, -0.5); // руки
    ell(-10, -48, 6, 6, color); ell(10, -48, 6, 6, color);         // уши
    ell(0, -38, 14, 12, color);                                    // голова
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ell(-6, -43, 4, 3, 'rgba(255,255,255,0.55)', false);
    ell(-7, -24, 4, 7, 'rgba(255,255,255,0.35)', false);
    ell(-5, -38, 1.8, 1.8, '#2a0a12', false); ell(5, -38, 1.8, 1.8, '#2a0a12', false);
    ctx.restore();
  }

  // леденец на палочке
  function drawLolly(o) {
    const cx = o.x + o.w / 2, cy = GROUND - o.h + o.w / 2;
    const r = o.w / 2;
    stick(cx, GROUND, cx, cy, 6, '#f4f0e6');
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;
    ell(cx, cy, r, r, '#fff4fa');
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = o.color; ctx.lineWidth = 6;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 7; a += 0.2) {
      const rr = a * (r / (Math.PI * 7));
      const px = cx + Math.cos(a + clock * 1.5) * rr, py = cy + Math.sin(a + clock * 1.5) * rr;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ell(cx - r * 0.4, cy - r * 0.45, r * 0.22, r * 0.14, 'rgba(255,255,255,0.6)', false, -0.6);
  }

  // сундук с сокровищами
  function drawChest(o) {
    const x = o.x, y = GROUND - o.h, w = o.w, h = o.h;
    ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    rrect(x, y + 14, w, h - 14, 4); ctx.fillStyle = '#8a5a2e'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.quadraticCurveTo(x + w / 2, y - 4, x + w, y + 16); ctx.closePath();
    ctx.fillStyle = '#a86c38'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffcf33';
    ctx.fillRect(x + 8, y + 6, 6, h - 8); ctx.fillRect(x + w - 14, y + 6, 6, h - 8);
    rrect(x + w / 2 - 7, y + 12, 14, 14, 3); ctx.fill(); ctx.stroke();
    ell(x + w / 2, y + 19, 2, 2, '#3b2010', false);
    ell(x + w * 0.3, y + 4, 4, 3, 'rgba(255, 230, 120, 0.9)', false); // блеск монет из щели
  }

  // морской ёж
  function drawUrchin(o) {
    const cx = o.x + o.w / 2, cy = GROUND - o.h / 2 + 4, r = o.w / 2 - 8;
    ctx.strokeStyle = '#2a0f3a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 18; i++) {
      const a = Math.PI + i / 17 * Math.PI + Math.sin(clock * 3 + i) * 0.04;
      ctx.moveTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7);
      ctx.lineTo(cx + Math.cos(a) * (r + 14), cy + Math.sin(a) * (r + 14));
    }
    ctx.stroke(); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, 0); ctx.lineTo(cx + r, GROUND); ctx.lineTo(cx - r, GROUND); ctx.closePath();
    ctx.fillStyle = '#5b2a7a'; ctx.fill(); ctx.stroke();
    ell(cx - r * 0.35, cy - r * 0.4, r * 0.25, r * 0.15, 'rgba(255,255,255,0.35)', false, -0.5);
  }

  // ветвистый коралл
  function drawCoral(o) {
    const cx = o.x + o.w / 2;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const branches = [[0, 0, 0, -o.h + 8], [0, -30, -20, -o.h + 22], [0, -44, 22, -o.h + 14], [-12, -56, -26, -o.h + 40], [12, -60, 26, -o.h + 34]];
    for (const [w, c] of [[12, '#3b1020'], [7, o.color]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of branches) { ctx.moveTo(cx + x1, GROUND + y1); ctx.lineTo(cx + x2, GROUND + y2); }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // медуза: колокол и щупальца
  function drawMedusa(o) {
    const top = obstTop(o), cx = o.x + o.w / 2;
    const pulse = Math.sin(clock * 4 + o.ph) * 3;
    ctx.strokeStyle = 'rgba(255, 150, 220, 0.85)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const tx = cx - 14 + i * 7;
      ctx.beginPath(); ctx.moveTo(tx, top + 26);
      ctx.quadraticCurveTo(tx + Math.sin(clock * 3 + i) * 6, top + 38, tx + Math.sin(clock * 3 + i + 1) * 5, top + o.h);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#8a1a6a'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - o.w / 2 - pulse, top + 28);
    ctx.bezierCurveTo(cx - o.w / 2, top - 6, cx + o.w / 2, top - 6, cx + o.w / 2 + pulse, top + 28);
    ctx.quadraticCurveTo(cx, top + 22, cx - o.w / 2 - pulse, top + 28);
    ctx.fillStyle = 'rgba(255, 120, 210, 0.75)'; ctx.fill(); ctx.stroke();
    ell(cx - 8, top + 8, 6, 4, 'rgba(255,255,255,0.6)', false, -0.4);
    ell(cx - 6, top + 16, 1.8, 1.8, '#3b0a2a', false); ell(cx + 6, top + 16, 1.8, 1.8, '#3b0a2a', false);
  }

  function drawObstacles() {
    for (const o of obstacles) {
      if (o.x > W + 40) continue;
      if (o.type === 'log') drawLog(o.x, GROUND - o.h, o.w, o.h);
      else if (o.type === 'rock') drawRock(o);
      else if (o.type === 'stump') drawStump(o);
      else if (o.type === 'drift') drawDrift(o);
      else if (o.type === 'iceblock') drawIceBlock(o);
      else if (o.type === 'choco') drawChoco(o);
      else if (o.type === 'gummy') drawGummyBear(o.x + o.w / 2, GROUND, 1, o.color);
      else if (o.type === 'lolly') drawLolly(o);
      else if (o.type === 'chest') drawChest(o);
      else if (o.type === 'urchin') drawUrchin(o);
      else if (o.type === 'coral') drawCoral(o);
      else if (o.type === 'medusa') drawMedusa(o);
      else drawSnowman(o);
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
      if (c.gem === 'crystal') drawCrystal(c.x, c.y + Math.sin(clock * 3 + c.phase) * 3, 1, sx);
      else if (c.gem === 'pearl') drawPearl(c.x, c.y + Math.sin(clock * 3 + c.phase) * 3, 11);
      else if (c.gem === 'candy') drawWrappedCandy(c.x, c.y + Math.sin(clock * 3 + c.phase) * 3, 1, Math.sin(clock * 3 + c.phase) * 0.25);
      else drawCoinShape(c.x, c.y + Math.sin(clock * 3 + c.phase) * 2, 12, sx);
    }
  }

  // ледяной кристалл (5 монет)
  function drawCrystal(x, y, s, sx) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Math.max(0.3, sx) * s, s);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#1f5f8f'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -17); ctx.lineTo(11, -5); ctx.lineTo(0, 17); ctx.lineTo(-11, -5); ctx.closePath();
    ctx.fillStyle = '#7fd8ff'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -5); ctx.lineTo(11, -5); ctx.moveTo(0, -17); ctx.lineTo(0, 17); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.moveTo(-1, -13); ctx.lineTo(-7, -5); ctx.lineTo(-1, -5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // конфета в фантике (5 монет)
  function drawWrappedCandy(x, y, s, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#7a1048'; ctx.lineJoin = 'round';
    ctx.fillStyle = '#ff9ad5';
    for (const d of [-1, 1]) { // хвостики фантика
      ctx.beginPath();
      ctx.moveTo(d * 9, 0); ctx.lineTo(d * 22, -9); ctx.lineTo(d * 19, 0); ctx.lineTo(d * 22, 9); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ell(0, 0, 12, 10, '#ff4d9a');
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 11, 9, 0, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    for (const sx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(sx - 4, -10); ctx.lineTo(sx + 4, 10); ctx.stroke(); }
    ctx.restore();
    ell(-4, -4, 3, 2, 'rgba(255,255,255,0.8)', false);
    ctx.restore();
  }

  // жемчужина (5 монет)
  function drawPearl(x, y, r) {
    ctx.strokeStyle = '#7f8fb0'; ctx.lineWidth = 2;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 1, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#eef0ff'); g.addColorStop(1, '#f2c6e6');
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill(); ctx.stroke();
    ell(x - r * 0.35, y - r * 0.4, r * 0.25, r * 0.16, 'rgba(255,255,255,0.95)', false, -0.5);
  }

  // маленькая рыбка, смотрит влево (плывёт назад вдоль следа)
  function fishPath(x, y, r) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.moveTo(x + r * 0.8, y); ctx.lineTo(x + r * 1.6, y - r * 0.6); ctx.lineTo(x + r * 1.6, y + r * 0.6); ctx.closePath();
  }

  function heartPath(x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
    ctx.closePath();
  }

  function flakePath(x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + i * Math.PI / 3;
      const cx = Math.cos(a), sy = Math.sin(a);
      ctx.moveTo(x, y); ctx.lineTo(x + cx * r, y + sy * r);
      // веточки
      const bx = x + cx * r * 0.55, by = y + sy * r * 0.55;
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + 0.7) * r * 0.35, by + Math.sin(a + 0.7) * r * 0.35);
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.7) * r * 0.35, by + Math.sin(a - 0.7) * r * 0.35);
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
    } else if (id === 'octopus') {
      // щупальца по бокам
      ctx.strokeStyle = OUT; ctx.lineCap = 'round';
      for (const [sx, d] of [[-16, -1], [-10, -1], [16, 1], [21, 1]]) {
        ctx.lineWidth = 7; ctx.strokeStyle = OUT;
        ctx.beginPath(); ctx.moveTo(sx, -54); ctx.quadraticCurveTo(sx + d * 8, -44, sx + d * 3 + Math.sin(clock * 4 + sx) * 3, -34); ctx.stroke();
        ctx.lineWidth = 4; ctx.strokeStyle = '#b05ad6';
        ctx.beginPath(); ctx.moveTo(sx, -54); ctx.quadraticCurveTo(sx + d * 8, -44, sx + d * 3 + Math.sin(clock * 4 + sx) * 3, -34); ctx.stroke();
      }
      ctx.lineCap = 'butt'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-19, -52); ctx.bezierCurveTo(-21, -82, 25, -82, 23, -52); ctx.closePath();
      ctx.fillStyle = '#b05ad6'; ctx.fill(); ctx.stroke();
      ell(-4, -64, 5, 5, '#ffffff'); ell(10, -64, 5, 5, '#ffffff');
      ell(-3, -64, 2.2, 2.2, '#1a1a1a', false); ell(11, -64, 2.2, 2.2, '#1a1a1a', false);
      for (const [px, py] of [[-12, -56], [0, -54], [14, -56]]) ell(px, py, 2, 2, '#e3a6ff', false);
    } else if (id === 'captain') {
      ell(2, -55, 23, 6, '#ffffff');
      ctx.beginPath(); ctx.moveTo(-18, -56); ctx.quadraticCurveTo(-20, -74, 2, -76); ctx.quadraticCurveTo(26, -74, 22, -56); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d2a4a'; ctx.fillRect(-17, -60, 38, 6);
      ctx.beginPath(); ctx.moveTo(6, -56); ctx.quadraticCurveTo(22, -56, 30, -50); ctx.quadraticCurveTo(18, -48, 6, -52); ctx.closePath();
      ctx.fillStyle = '#1d2a4a'; ctx.fill(); ctx.stroke();
      // золотой якорь
      ctx.strokeStyle = '#ffcf33'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(2, -72); ctx.lineTo(2, -63); ctx.moveTo(-2, -69); ctx.lineTo(6, -69);
      ctx.moveTo(-2, -65); ctx.quadraticCurveTo(2, -61, 6, -65); ctx.stroke();
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
    } else if (id === 'cupcake') {
      // бумажная формочка
      ctx.beginPath();
      ctx.moveTo(-17, -66); ctx.lineTo(21, -66); ctx.lineTo(17, -51); ctx.lineTo(-13, -51); ctx.closePath();
      ctx.fillStyle = '#ffd84a'; ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d9a514'; ctx.lineWidth = 1.5;
      for (const fx of [-9, -2, 5, 12]) { ctx.beginPath(); ctx.moveTo(fx, -64); ctx.lineTo(fx + 0.5, -53); ctx.stroke(); }
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
      // крем
      ctx.beginPath();
      ctx.moveTo(-20, -65); ctx.quadraticCurveTo(-22, -76, -10, -76); ctx.quadraticCurveTo(-8, -86, 3, -84);
      ctx.quadraticCurveTo(14, -86, 14, -77); ctx.quadraticCurveTo(26, -76, 24, -65); ctx.closePath();
      ctx.fillStyle = '#ffc2e2'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-10, -73, 6, 2); ctx.fillRect(4, -79, 5, 2);
      for (const [sx, sy, c] of [[-14, -69, '#3fb6ff'], [-2, -72, '#4fd65a'], [10, -70, '#ffb020'], [17, -67, '#9a5cff']]) {
        ctx.fillStyle = c; ctx.fillRect(sx, sy, 4, 2);
      }
      // вишенка
      ctx.beginPath(); ctx.moveTo(4, -90); ctx.quadraticCurveTo(8, -97, 12, -97); ctx.stroke();
      ell(3, -88, 5, 5, '#e8213f');
      ell(1.5, -89.5, 1.5, 1.2, 'rgba(255,255,255,0.8)', false);
    } else if (id === 'pompom') {
      domePath(); ctx.fillStyle = '#3b82f6'; ctx.fill(); ctx.stroke();
      ctx.save(); domePath(); ctx.clip();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-20, -63, 44, 4);
      ctx.restore();
      rrect(-19, -55, 42, 8, 4); ctx.fillStyle = '#e8eef6'; ctx.fill(); ctx.stroke();
      ell(2, -73, 7, 7, '#ffffff');
    } else if (id === 'ushanka') {
      // уши-клапаны
      rrect(-22, -56, 11, 24, 5); ctx.fillStyle = '#7a5236'; ctx.fill(); ctx.stroke();
      rrect(15, -58, 11, 22, 5); ctx.fill(); ctx.stroke();
      domePath(); ctx.fillStyle = '#7a5236'; ctx.fill(); ctx.stroke();
      rrect(-20, -60, 44, 11, 5); ctx.fillStyle = '#a9805e'; ctx.fill(); ctx.stroke();
      ell(2, -55, 4, 3, '#e8c34a');
    } else if (id === 'santa') {
      ctx.beginPath();
      ctx.moveTo(-18, -54); ctx.quadraticCurveTo(-4, -86, 14, -88);
      ctx.quadraticCurveTo(28, -86, 34, -70); ctx.quadraticCurveTo(22, -76, 22, -54);
      ctx.closePath(); ctx.fillStyle = '#d6263b'; ctx.fill(); ctx.stroke();
      ell(36, -68, 6, 6, '#ffffff');
      rrect(-21, -58, 46, 10, 5); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
    } else if (id === 'cowboy') {
      ell(2, -54, 31, 6, '#9a6232', true, -0.04);
      ctx.beginPath();
      ctx.moveTo(-15, -55); ctx.lineTo(-13, -75); ctx.quadraticCurveTo(-5, -79, 2, -72);
      ctx.quadraticCurveTo(9, -79, 17, -75); ctx.lineTo(19, -55);
      ctx.closePath(); ctx.fillStyle = '#a86c38'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5a3418'; ctx.fillRect(-14.5, -62, 33, 5);
    } else if (id === 'tophat') {
      rrect(-12, -92, 28, 38, 3); ctx.fillStyle = '#1d1d24'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c0283c'; ctx.fillRect(-10.5, -66, 25, 6);
      ell(2, -54, 22, 5, '#1d1d24');
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-8, -88, 4, 20);
    } else if (id === 'wizard') {
      ctx.beginPath();
      ctx.moveTo(-19, -53); ctx.quadraticCurveTo(-4, -80, 0, -104);
      ctx.quadraticCurveTo(10, -100, 14, -94); ctx.quadraticCurveTo(10, -80, 23, -53);
      ctx.closePath(); ctx.fillStyle = '#5b3fbf'; ctx.fill(); ctx.stroke();
      ell(2, -53, 26, 5.5, '#4a30a3');
      ctx.fillStyle = '#ffe066';
      starPath(-2, -72, 4); ctx.fill();
      starPath(9, -64, 3); ctx.fill();
      starPath(4, -88, 2.5); ctx.fill();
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
    } else if (id === 'skimask') {
      ctx.strokeStyle = '#222'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-1, -46); ctx.lineTo(-22, -49); ctx.stroke();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#222';
      rrect(-2, -52, 27, 12, 6);
      const g = ctx.createLinearGradient(0, -52, 0, -40);
      g.addColorStop(0, '#ffd23f'); g.addColorStop(1, '#ff6a1f');
      ctx.fillStyle = g; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(2, -50, 6, 2);
    } else if (id === 'glasses3d') {
      ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-1, -46); ctx.lineTo(-9, -48); ctx.stroke();
      ctx.fillStyle = 'rgba(255,40,60,0.75)'; ctx.fillRect(0, -50, 10, 8);
      ctx.fillStyle = 'rgba(40,200,255,0.75)'; ctx.fillRect(13, -50, 10, 8);
      ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = 2.5;
      ctx.strokeRect(-1, -51, 25, 10);
      ctx.beginPath(); ctx.moveTo(11.5, -51); ctx.lineTo(11.5, -41); ctx.stroke();
    } else if (id === 'divemask') {
      // трубка
      ctx.strokeStyle = '#222'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, -40); ctx.quadraticCurveTo(-14, -44, -12, -76); ctx.stroke();
      ctx.strokeStyle = '#ff7a1f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-4, -40); ctx.quadraticCurveTo(-14, -44, -12, -76); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#222'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-1, -47); ctx.lineTo(-22, -50); ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#1d3a5a';
      rrect(-3, -55, 30, 16, 7); ctx.fillStyle = 'rgba(120, 210, 255, 0.55)'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(1, -52, 8, 2.5);
    } else if (id === 'heartglasses') {
      ctx.strokeStyle = '#a3135e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10.5, -46); ctx.lineTo(13, -46); ctx.moveTo(0, -46); ctx.lineTo(-9, -48); ctx.stroke();
      for (const hx of [5, 18.5]) {
        heartPath(hx, -46, 6.5); ctx.fillStyle = '#ff3d7f'; ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(1.5, -49, 2.5, 2); ctx.fillRect(15, -49, 2.5, 2);
    } else if (id === 'monocle') {
      ctx.strokeStyle = '#d4a52c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(22, -41); ctx.quadraticCurveTo(28, -30, 21, -18); ctx.stroke();
      ctx.lineWidth = 2.5;
      ell(17, -45, 6.5, 6.5, 'rgba(200,230,255,0.35)');
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(13.5, -48, 2, 3);
    }
  }

  // ---------- Бобёр ----------
  // pose: { ph, air, dead, spin, rot, squash, hat, glasses }
  function drawBeaverBody(p) {
    const ph = p.ph, air = p.air;
    const pal = PALETTES[p.skin] || PALETTES.default;
    ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';

    // хвост
    ctx.save();
    ctx.translate(-20, -12);
    ctx.rotate(-0.45 + (air ? -0.35 : Math.sin(ph * 2) * 0.12));
    ell(-15, 0, 18, 8, pal.tail);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = -2; k <= 2; k++) { ctx.moveTo(-15 + k * 6 - 3, -5); ctx.lineTo(-15 + k * 6 + 3, 5); }
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;

    const f1 = air ? -5 : Math.sin(ph) * 8;
    const f2 = air ? 7 : -Math.sin(ph) * 8;
    ell(-6 + f2, -2, 9, 5, pal.footB);

    // уши
    ell(-12, -53, 7, 7, pal.ear);
    ell(10, -56, 7, 7, pal.ear);
    ell(-12, -53, 3.5, 3.5, '#e8a08a', false);
    ell(10, -56, 3.5, 3.5, '#e8a08a', false);

    // тело
    ell(0, -30, 25, 28, pal.body);
    ell(7, -23, 15, 17, pal.belly, false);

    // морда
    ell(15, -34, 10, 7, pal.belly);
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
    ell(13 + (air ? 3 : Math.sin(ph) * 4), -18 + (air ? -6 : 0), 5, 7, pal.arm);
    ell(6 + f1, -2, 10, 5, pal.footF);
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
    const onSled = run.sled && !run.rocket && !run.stilts && !dead;
    const bob = air || run.stilts || onSled ? 0 : -Math.abs(Math.sin(b.runT)) * 3;
    if (b.inv > 0 && Math.floor(clock * 16) % 2 === 0) return; // мигание после спасения
    if (run.stilts && !run.rocket && !dead) drawStilts(BX, b.y, b.runT, air);
    drawBeaverAt(BX, b.y + bob - (onSled ? 8 : 0), {
      ph: run.stilts || onSled ? 0 : b.runT, air: air || run.stilts || onSled, dead,
      spin: b.spin, rot: dead && b.dieType === 'hit' ? b.rot : 0, squash: b.squash,
      hat: save.hat, glasses: save.glasses, skin: save.skin,
    });
    if (run.bear && !run.rocket && !dead) { // мишка едет у бобра на спине
      drawGummyBear(BX - 20, b.y + bob - 50 + Math.sin(clock * 12) * 1.5, 0.42, '#ff4d6d');
    }
    if (run.gum && !run.rocket && !dead) { // пузырь из жвачки: в воздухе раздувается
      const r = air ? 12 + Math.sin(clock * 6) * 2 : 5 + Math.sin(clock * 4);
      ctx.strokeStyle = '#a3135e'; ctx.lineWidth = 2;
      ell(BX + 26 + r * 0.7, b.y + bob - 34, r, r, 'rgba(255, 143, 200, 0.92)');
      ell(BX + 23 + r * 0.6, b.y + bob - 38, r * 0.3, r * 0.22, 'rgba(255,255,255,0.75)', false);
    }
    if (run.flippers && !run.dolphin && !run.rocket && !dead) { // ласты на лапах
      ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      const kick = air ? Math.sin(clock * 14) * 0.4 : Math.sin(b.runT) * 0.3;
      for (const [fx, c, k] of [[BX - 6, '#ff8a1f', kick], [BX + 10, '#ffb020', -kick]]) {
        ctx.save(); ctx.translate(fx, b.y + bob - 2); ctx.rotate(k);
        ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(18, -6); ctx.lineTo(18, 5); ctx.closePath();
        ctx.fillStyle = c; ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    if (run.shield && !dead) { // пузырь-щит
      const r = 42 + Math.sin(clock * 3) * 2;
      ctx.strokeStyle = 'rgba(170, 225, 255, 0.85)'; ctx.lineWidth = 2.5;
      ell(BX + 2, b.y + bob - 30, r, r * 0.95, 'rgba(160, 220, 255, 0.18)');
      ell(BX - 14, b.y + bob - 54, 10, 6, 'rgba(255,255,255,0.7)', false, -0.6);
    }
    if (run.dolphin && !dead) {
      ctx.save();
      ctx.translate(BX - 4, b.y + 22);
      ctx.rotate(Math.cos(clock * 3.2) * -0.25); // нос вверх на подъёме, вниз на спуске
      drawDolphinShape();
      ctx.restore();
    }
    if (run.rocket && !dead) {
      ctx.save();
      ctx.translate(BX - 2, b.y + 8);
      drawRocketShape(true);
      ctx.restore();
    }
    if (onSled) {
      ctx.save();
      ctx.translate(BX, b.y);
      drawSledShape();
      ctx.restore();
    }
  }

  // дельфин: центр спины в 0,0, смотрит вправо
  function drawDolphinShape() {
    ctx.lineWidth = 3; ctx.strokeStyle = '#1d3550'; ctx.lineJoin = 'round';
    // хвост
    ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(-74, -14); ctx.lineTo(-68, 2); ctx.lineTo(-74, 16); ctx.closePath();
    ctx.fillStyle = '#4f8fc4'; ctx.fill(); ctx.stroke();
    // спинной плавник
    ctx.beginPath(); ctx.moveTo(-14, -12); ctx.quadraticCurveTo(-8, -32, 4, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
    // тело
    ctx.beginPath();
    ctx.moveTo(-54, 2); ctx.quadraticCurveTo(-30, -18, 20, -12); ctx.quadraticCurveTo(44, -8, 58, 2);
    ctx.quadraticCurveTo(44, 8, 30, 10); ctx.quadraticCurveTo(-10, 22, -54, 2); ctx.closePath();
    ctx.fillStyle = '#5ea6dc'; ctx.fill(); ctx.stroke();
    // светлое брюхо
    ctx.beginPath(); ctx.moveTo(-36, 8); ctx.quadraticCurveTo(0, 18, 36, 8); ctx.quadraticCurveTo(0, 12, -36, 8); ctx.closePath();
    ctx.fillStyle = '#d8eefc'; ctx.fill();
    // плавник сбоку, глаз, улыбка
    ctx.beginPath(); ctx.moveTo(4, 6); ctx.lineTo(-6, 22); ctx.lineTo(14, 9); ctx.closePath(); ctx.fillStyle = '#4f8fc4'; ctx.fill(); ctx.stroke();
    ell(36, -4, 2.6, 2.6, '#10202e', false);
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(44, 4); ctx.quadraticCurveTo(50, 6, 56, 3); ctx.stroke();
  }

  // санки, полозья на y=0
  function drawSledShape() {
    ctx.lineJoin = 'round';
    stick(-30, 0, 26, 0, 4, '#c0283c');                       // полоз
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.quadraticCurveTo(40, 0, 36, -14); ctx.stroke();
    ctx.strokeStyle = '#c0283c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.quadraticCurveTo(40, 0, 36, -14); ctx.stroke();
    ctx.lineCap = 'butt';
    stick(-20, 0, -20, -7, 3, '#8a5a2e');
    stick(16, 0, 16, -7, 3, '#8a5a2e');
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;
    rrect(-32, -13, 60, 7, 3); ctx.fillStyle = '#c08a4e'; ctx.fill(); ctx.stroke();
  }

  // ракета, центр в 0,0, длина ~76
  function drawRocketShape(flame) {
    ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    if (flame) {
      const f = 14 + Math.sin(clock * 40) * 5;
      ctx.beginPath(); ctx.moveTo(-32, -7); ctx.lineTo(-32 - f * 1.6, 0); ctx.lineTo(-32, 7); ctx.closePath();
      ctx.fillStyle = '#ff7a1f'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-32, -4); ctx.lineTo(-32 - f, 0); ctx.lineTo(-32, 4); ctx.closePath();
      ctx.fillStyle = '#ffe14d'; ctx.fill();
    }
    // стабилизаторы
    ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(-38, -20); ctx.lineTo(-30, -8); ctx.closePath();
    ctx.fillStyle = '#3b82f6'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-26, 8); ctx.lineTo(-38, 20); ctx.lineTo(-30, 8); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // корпус и нос
    ctx.beginPath();
    ctx.moveTo(-32, -10); ctx.lineTo(20, -10); ctx.quadraticCurveTo(38, -6, 42, 0);
    ctx.quadraticCurveTo(38, 6, 20, 10); ctx.lineTo(-32, 10); ctx.closePath();
    ctx.fillStyle = '#e8344a'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-14, -8.5, 8, 17);
    ell(24, 0, 5, 5, '#9fd8ff');
  }

  function drawShadow() {
    const b = beaver;
    if (state === 'dying' || state === 'over' || state === 'shop') return;
    if (shore && BX > shore.x) return; // на спуске в воду тени нет
    // тень падает на ближайшую платформу под бобром или на землю
    const under = run.stilts || run.rocket ? null : platforms.filter((p) => BX > p.x && BX < p.x + p.w && p.y >= b.y - 1)
      .sort((a, c) => a.y - c.y)[0];
    if (!under && !run.stilts && pits.some((p) => BX > p.x && BX < p.x + p.w)) return;
    const sy = under ? under.y : GROUND;
    const k = Math.max(0.3, 1 - ((under ? under.y : floorY()) - b.y) / 300);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(BX, sy + 2, 24 * k, 5 * k, 0, 0, Math.PI * 2);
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
    rocket() {
      ctx.save(); ctx.rotate(-0.5); ctx.scale(0.78, 0.78); drawRocketShape(true); ctx.restore();
    },
    clover() {
      stick(2, 6, 8, 28, 4, '#3f8a24');
      ctx.lineWidth = 3; ctx.strokeStyle = OUT;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        ell(Math.cos(a) * 11, Math.sin(a) * 11 - 4, 10, 10, i % 2 ? '#4fb53a' : '#5fca45');
      }
      ell(0, -4, 4, 4, '#3f8a24', false);
    },
    bubbles() {
      ctx.strokeStyle = '#bfeaff'; ctx.lineWidth = 3;
      for (const [x, y, r] of [[-14, 10, 9], [6, -4, 12], [18, 18, 6], [-6, -20, 6], [20, -22, 4]]) {
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      }
    },
    stars() {
      for (const [x, y, r, c] of [[-12, 6, 12, '#ffe066'], [12, -10, 9, '#ffffff'], [14, 16, 6, '#ffe066'], [-16, -18, 5, '#ffffff']]) {
        starPath(x, y, r); ctx.fillStyle = c; ctx.fill();
      }
    },
    rainbow() {
      const colors = ['#ff4d4d', '#ff9f1a', '#ffe14d', '#4fd65a', '#3fa2ff', '#9a5cff'];
      ctx.lineWidth = 5;
      colors.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.beginPath(); ctx.arc(0, 16, 30 - i * 5, Math.PI, 0); ctx.stroke();
      });
    },
    snowball() {
      ctx.strokeStyle = '#8fb4d8'; ctx.lineWidth = 3;
      ell(0, 0, 22, 22, '#ffffff');
      ell(-6, -7, 7, 5, '#eef6ff', false);
      ctx.fillStyle = '#c9dcef';
      ctx.beginPath(); ctx.arc(0, 0, 22, 0.2, 1.9); ctx.closePath(); ctx.fill();
    },
    sled() { ctx.save(); ctx.translate(-4, 10); ctx.scale(0.95, 0.95); drawSledShape(); ctx.restore(); },
    gum() {
      ctx.strokeStyle = '#a3135e'; ctx.lineWidth = 3;
      ell(2, -2, 26, 26, '#ff8fc8');
      ell(-8, -12, 8, 5, 'rgba(255,255,255,0.75)', false, -0.5);
      ell(14, 8, 3, 3, 'rgba(255,255,255,0.5)', false);
    },
    bear() { drawGummyBear(0, 28, 0.95, '#ff4d6d'); },
    flippers() {
      ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      for (const [dx, rot, c] of [[-10, -0.25, '#ff8a1f'], [10, 0.25, '#ffb020']]) {
        ctx.save(); ctx.translate(dx, 4); ctx.rotate(rot);
        ctx.beginPath(); ctx.moveTo(-7, -20); ctx.lineTo(7, -20); ctx.lineTo(13, 22); ctx.quadraticCurveTo(0, 28, -13, 22); ctx.closePath();
        ctx.fillStyle = c; ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-6, 20); ctx.moveTo(4, -8); ctx.lineTo(6, 20); ctx.stroke();
        ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.restore();
      }
    },
    dolphin() { ctx.save(); ctx.scale(0.62, 0.62); ctx.translate(0, 6); drawDolphinShape(); ctx.restore(); },
    shield() {
      ctx.strokeStyle = 'rgba(160, 220, 255, 0.95)'; ctx.lineWidth = 3;
      ell(0, 0, 26, 26, 'rgba(160, 220, 255, 0.3)');
      ell(-9, -10, 8, 5, 'rgba(255,255,255,0.85)', false, -0.6);
      ell(12, 10, 3, 3, 'rgba(255,255,255,0.6)', false);
    },
    fish() {
      for (const [x, y, r, c] of [[-10, 6, 13, '#ff9a2f'], [12, -12, 9, '#ffd23f'], [14, 16, 7, '#ff9a2f']]) {
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
        fishPath(x, y, r); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
        ell(x - r * 0.45, y - r * 0.1, 1.8, 1.8, '#1a1a1a', false);
      }
    },
    pearls() { for (const [x, y, r] of [[-8, 4, 14], [14, -12, 9], [14, 16, 7]]) drawPearl(x, y, r); },
    sprinkles() {
      [[-18, -10, 0.4], [-4, 6, -0.7], [10, -14, 1.1], [16, 12, 0.2], [-14, 18, -0.2], [2, -24, 0.8], [22, -2, -1]].forEach(([x, y, a], i) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = GUMMY_COLORS[i % GUMMY_COLORS.length];
        rrect(-7, -2.5, 14, 5, 2.5); ctx.fill();
        ctx.restore();
      });
    },
    hearts() {
      ctx.strokeStyle = '#a3135e'; ctx.lineWidth = 2.5;
      for (const [x, y, r, c] of [[-8, 4, 15, '#ff3d7f'], [16, -14, 9, '#ff9ad5'], [18, 18, 6, '#ff9ad5']]) {
        heartPath(x, y, r); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
      }
    },
    snowflakes() {
      for (const [x, y, r] of [[-8, 4, 16], [16, -16, 8], [16, 18, 6]]) {
        flakePath(x, y, r, 0.3); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.stroke();
      }
      ctx.lineCap = 'butt';
    },
    aurora() {
      const colors = ['#5dffb0', '#3fe0c8', '#5aa8ff', '#b46cff'];
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      colors.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.beginPath(); ctx.moveTo(-28, -10 + i * 8);
        ctx.bezierCurveTo(-10, -26 + i * 8, 8, 6 + i * 8, 28, -12 + i * 8); ctx.stroke();
      });
      ctx.lineCap = 'butt';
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
      ctx.globalAlpha = (1 - p.life / p.max) * (p.alpha || 1);
      if (p.shape === 'flake') {
        flakePath(p.x, p.y, p.size, (p.rot || 0) + p.life * 2);
        ctx.strokeStyle = p.color; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
      } else if (p.shape === 'ball') {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#8fb4d8'; ctx.lineWidth = 2;
        ell(p.x, p.y, p.size, p.size, '#ffffff');
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke();
      } else if (p.shape === 'star') {
        starPath(p.x, p.y, p.size); ctx.fillStyle = p.color; ctx.fill();
      } else if (p.shape === 'fish') {
        fishPath(p.x, p.y + Math.sin(p.life * 10 + (p.ph || 0)) * 3, p.size); ctx.fillStyle = p.color; ctx.fill();
      } else if (p.shape === 'pearl') {
        drawPearl(p.x, p.y, p.size);
      } else if (p.shape === 'heart') {
        heartPath(p.x, p.y, p.size); ctx.fillStyle = p.color; ctx.fill();
      } else if (p.rot) {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.life * 8);
        ctx.fillStyle = p.color;
        ctx.fillRect(-(p.w || p.size) / 2, -(p.h || p.size) / 2, p.w || p.size, p.h || p.size);
        ctx.restore();
      } else {
        const w = p.w || p.size, h = p.h || p.size;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
      }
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

  function drawPauseButton() {
    const { x, y, w, h } = PAUSE_BTN;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rrect(x, y, w, h, 10); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 11, y + 10, 5, 16);
    ctx.fillRect(x + 20, y + 10, 5, 16);
  }

  function drawHUD() {
    if (state === 'play' || state === 'dying' || state === 'paused') {
      drawCoinShape(32, 32, 14, 1);
      text(String(runCoins), 56, 33, 30, '#ffe066', 'left');
      text(`${Math.floor(dist / PX_PER_METER)} м`, SW / 2, 33, 30);
      if (portrait) text(`Рекорд ${save.best} м`, SW / 2, 64, 18, '#cfe8c0');
      else text(`Рекорд ${save.best} м`, SW - 106, 31, 20, '#cfe8c0', 'right');
      const yWinter = portrait ? 190 : 100, yBanner = portrait ? 160 : 72;
      if (zone === 'summer') {
        const left = WINTER_AT_M - Math.floor(dist / PX_PER_METER);
        if (left <= 200 && left > 0) text(`До зимы ${left} м ❄`, SW / 2, yWinter, 18, '#d6f0ff');
      } else if (zone === 'winter') {
        const left = CANDY_AT_M - Math.floor(dist / PX_PER_METER);
        if (left <= 200 && left > 0) text(`До Конфетной страны ${left} м 🍭`, SW / 2, yWinter, 18, '#ffc8e6');
      } else if (zone === 'candy') {
        const left = WATER_AT_M - Math.floor(dist / PX_PER_METER);
        if (shore) { if (!banner) text(shore.dive ? 'Ныряем! 🌊' : 'Пляж 🏖 Впереди море!', SW / 2, yWinter, 18, '#9fe6ff'); }
        else if (left <= 200 && left > 0) text(`До подводного мира ${left} м 🌊`, SW / 2, yWinter, 18, '#9fe6ff');
      }
      // плашки бонусов; если не влезают в строку — переносим
      let cx = 16, cy = portrait ? 88 : 56;
      const add = (...args) => {
        const w = 54 + args[1].length * 10;
        if (cx + w > SW - 12) { cx = 16; cy += 40; }
        cx += chip(cx, cy, ...args);
      };
      if (run.rocket) add('rocket', `${Math.max(0, Math.ceil(run.rocketT))} с`, run.rocketT / ROCKET_TIME);
      if (run.stilts) add('stilts', `${Math.max(0, Math.ceil(run.stiltT))} с`, run.stiltT / STILT_TIME);
      if (run.magnet) add('magnet', 'магнит');
      if (run.double) add('double', 'x2');
      if (run.clover) add('clover', 'клевер');
      if (run.sled && !run.rocket) add('sled', `${Math.max(0, Math.ceil(run.sledT))} с`, run.sledT / SLED_TIME);
      if (run.snowball) add('snowball', 'ямы');
      if (run.dolphin) add('dolphin', `${Math.max(0, Math.ceil(run.dolphinT))} с`, run.dolphinT / DOLPHIN_TIME);
      if (run.flippers) add('flippers', `${Math.max(0, Math.ceil(run.flipT))} с`, run.flipT / FLIP_TIME);
      if (run.shield) add('shield', 'щит');
      if (run.gum && !run.rocket) add('gum', `${Math.max(0, Math.ceil(run.gumT))} с`, run.gumT / GUM_TIME);
      if (run.bear && !run.rocket) add('bear', `${Math.max(0, Math.ceil(run.bearT))} с`, run.bearT / BEAR_TIME);
      if (save.inv.log > 0) add('log', `×${save.inv.log}`);
      if (banner) {
        ctx.globalAlpha = Math.min(1, banner.t * 3, (3 - banner.t) * 2);
        text(banner.str, SW / 2, yBanner, 24, '#d6dcff');
        ctx.globalAlpha = 1;
      }
      if (state === 'play') drawPauseButton();
    } else if (state !== 'shop') {
      drawCoinShape(32, 32, 14, 1);
      text(`Копилка: ${save.coins}`, 56, 33, 24, '#ffe066', 'left');
    }
    if (state !== 'shop') drawMuteButton();
  }

  // текст с переносом по словам; возвращает y под последней строкой
  function textWrap(str, x, y, size, color, maxW) {
    ctx.font = `bold ${size}px ${FONT}`;
    const lines = [];
    let line = '';
    for (const word of str.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (line && ctx.measureText(t).width > maxW) { lines.push(line); line = word; } else line = t;
    }
    if (line) lines.push(line);
    const lh = Math.round(size * 1.3);
    lines.forEach((l, i) => text(l, x, y + i * lh, size, color));
    return y + lines.length * lh;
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
    if (save.inv.rocket > 0) parts.push('ракета');
    if (save.inv.stilts > 0) parts.push(`ходули (ещё ${save.inv.stilts})`);
    if (save.inv.magnet > 0) parts.push('магнит');
    if (save.inv.double > 0) parts.push('x2');
    if (save.inv.clover > 0) parts.push('клевер');
    if (save.inv.sled > 0) parts.push('санки');
    if (save.inv.snowball > 0) parts.push('снежок');
    if (save.inv.gum > 0) parts.push('жвачка');
    if (save.inv.bear > 0) parts.push('мармеладный мишка');
    if (save.inv.dolphin > 0) parts.push('дельфин');
    if (save.inv.flippers > 0) parts.push('ласты');
    if (save.inv.shield > 0) parts.push('пузырь-щит');
    if (save.inv.log > 0) parts.push(`брёвнышки ×${save.inv.log}`);
    return parts.length ? 'В забеге: ' + parts.join(', ') : '';
  }

  function drawOverlay() {
    if (portrait) { drawOverlayPortrait(); return; }
    if (state === 'menu') {
      text('Jumping Beaver', W / 2, 120, 64, '#ffd84a');
      text('Беги, собирай монетки, перепрыгивай препятствия', W / 2, 180, 22, '#fff');
      text(TOUCH ? 'Тап — прыжок • ещё тап в воздухе — двойной'
        : 'Тап / клик / пробел — прыжок • ещё раз в воздухе — двойной', W / 2, 212, 18, '#cfe8c0');
      if (!TOUCH) text('P — пауза • S — магазин • M — звук', W / 2, 434, 15, '#9fb592');
      if (save.best > 0) text(`Рекорд: ${save.best} м`, W / 2, 252, 20, '#cfe8c0');
      text(`❄ ${WINTER_AT_M} м — зима • 🍭 ${CANDY_AT_M} м — конфеты • 🌊 ${WATER_AT_M} м — под водой`, W / 2, 406, 16, '#d6f0ff');
      const nb = nextRunBoosts();
      if (nb) text(nb, W / 2, 376, 18, '#ffcf8a');
    } else if (state === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, W, H);
      text('Пауза', W / 2, 210, 56, '#ffd84a');
      if (!TOUCH) text('P — продолжить • S — магазин', W / 2, 352, 18, '#cfe8c0');
      text('Бонусы, купленные сейчас, включатся в следующем забеге', W / 2, 384, 15, '#9fb592');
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
      if (run.enteredWater) text('🌊 Ты добрался до подводного мира! 🌊', W / 2, 312, 18, '#9fe6ff');
      else if (run.enteredCandy) text('🍭 Ты добежал до Конфетной страны! 🍭', W / 2, 312, 18, '#ffc8e6');
      else if (run.enteredWinter) text('❄ Ты добежал до зимы! ❄', W / 2, 312, 18, '#d6f0ff');
      else if (nb) text(nb, W / 2, 312, 16, '#ffcf8a');
      if (overReady() && !TOUCH) text('пробел — ещё раз • S — магазин', W / 2, 412, 15, '#9fb592');
    }
  }

  // Вертикальный экран: всё текстовое — в небе над миром, кнопки — HTML (см. resize)
  function drawOverlayPortrait() {
    const cx = SW / 2;
    if (state === 'menu') {
      const t = LAY.menu;
      text('Jumping', cx, t, 60, '#ffd84a');
      text('Beaver', cx, t + 62, 60, '#ffd84a');
      text('Беги, собирай монетки,', cx, t + 120, 22, '#fff');
      text('перепрыгивай препятствия', cx, t + 148, 22, '#fff');
      text(TOUCH ? 'Тап — прыжок, ещё тап в воздухе — двойной' : 'Клик / пробел — прыжок, ещё раз — двойной',
        cx, t + 180, 18, '#cfe8c0');
      let y = t + 300;
      if (save.best > 0) { text(`Рекорд: ${save.best} м`, cx, y, 20, '#cfe8c0'); y += 32; }
      const nb = nextRunBoosts();
      if (nb) y = textWrap(nb, cx, y, 18, '#ffcf8a', SW - 60) + 6;
      text(`❄ ${WINTER_AT_M} м — зима`, cx, y, 17, '#d6f0ff');
      y += 26;
      text(`🍭 ${CANDY_AT_M} м — Конфетная страна`, cx, y, 17, '#ffc8e6');
      y += 26;
      text(`🌊 ${WATER_AT_M} м — подводный мир`, cx, y, 17, '#9fe6ff');
      if (!TOUCH) text('P — пауза • S — магазин • M — звук', cx, y + 30, 15, '#9fb592');
    } else if (state === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, SW, SH);
      const t = LAY.pause;
      text('Пауза', cx, t, 60, '#ffd84a');
      let y = t + 160;
      if (!TOUCH) { text('P — продолжить • S — магазин', cx, y, 17, '#cfe8c0'); y += 30; }
      textWrap('Бонусы, купленные сейчас, включатся в следующем забеге', cx, y, 17, '#9fb592', SW - 80);
    } else if (state === 'over') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, SW, SH);
      const t = LAY.over;
      panel(24, t, SW - 48, 420);
      text('Забег окончен', cx, t + 50, 42, '#ffd84a');
      const m = Math.floor(dist / PX_PER_METER);
      drawCoinShape(100, t + 116, 14, 1);
      text(`+${runCoins}`, 122, t + 117, 34, '#ffe066', 'left');
      text(`${m} м`, SW - 90, t + 117, 34, '#fff', 'right');
      text(newBest ? 'Новый рекорд!' : `Рекорд: ${save.best} м`, cx, t + 168, 24, newBest ? '#7cff6b' : '#cfe8c0');
      text(`В копилке: ${save.coins}`, cx, t + 206, 24, '#ffe066');
      const nb = nextRunBoosts();
      if (run.enteredWater) textWrap('🌊 Ты добрался до подводного мира! 🌊', cx, t + 240, 19, '#9fe6ff', SW - 100);
      else if (run.enteredCandy) textWrap('🍭 Ты добежал до Конфетной страны! 🍭', cx, t + 240, 19, '#ffc8e6', SW - 100);
      else if (run.enteredWinter) text('❄ Ты добежал до зимы! ❄', cx, t + 246, 19, '#d6f0ff');
      else if (nb) textWrap(nb, cx, t + 240, 16, '#ffcf8a', SW - 100);
      if (overReady() && !TOUCH) text('пробел — ещё раз • S — магазин', cx, t + 392, 15, '#9fb592');
    }
  }

  // ---------- Интерфейс: кнопки и магазин ----------
  const el = {
    menuButtons: document.getElementById('menuButtons'),
    overButtons: document.getElementById('overButtons'),
    pauseButtons: document.getElementById('pauseButtons'),
    shop: document.getElementById('shop'),
    balance: document.getElementById('balance'),
    shopBody: document.getElementById('shopBody'),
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
    else if (act === 'resume') state = 'play';
    else if (act === 'buy') buy(btn.dataset.id);
    else if (act === 'wear') toggleWear(btn.dataset.id);
  });

  function openShop() {
    shopReturn = state === 'over' ? 'over' : state === 'play' || state === 'paused' ? 'paused' : 'menu';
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
    const pose = { ph: 0, air: false, dead: false, spin: 0, rot: 0, squash: 0 };
    pose[item.kind] = item.id;
    return pose;
  }

  // верхняя точка шапки — чтобы высокие шапки помещались в иконку
  const HAT_TOP = { octopus: 82, captain: 80, cupcake: 96, cap: 72, cowboy: 80, viking: 86, tophat: 94, wizard: 106, crown: 82, propeller: 84, pompom: 82, ushanka: 74, santa: 90 };

  function paintItemIcon(cv, item) {
    paintCanvas(cv, () => {
      if (item.kind === 'boost' || item.kind === 'trail') {
        drawIcon(item.id, 36, 36, 0.95);
        return;
      }
      ctx.save();
      if (item.kind === 'hat') {
        const s = Math.min(0.85, 64 / HAT_TOP[item.id]);
        ctx.translate(36, 69);
        ctx.scale(s, s);
      } else if (item.kind === 'glasses') {
        ctx.translate(36, 76);
        ctx.scale(1.15, 1.15);
      } else {
        ctx.translate(38, 68);
        ctx.scale(0.95, 0.95);
      }
      ctx.translate(-3, 0);
      drawBeaverBody(wearPose(item));
      ctx.restore();
    });
  }

  function paintPreview() {
    paintCanvas(el.preview, () => {
      const top = save.hat ? HAT_TOP[save.hat] : 62;
      const s = Math.min(0.85, 62 / top);
      ctx.save();
      ctx.translate(38, 68);
      ctx.scale(s, s);
      drawBeaverBody({ ph: clock * 6, air: false, dead: false, spin: 0, rot: 0, squash: 0, hat: save.hat, glasses: save.glasses, skin: save.skin });
      ctx.restore();
    });
  }

  function coinLabel(n) { return `<span class="coin"></span>${n}`; }

  function renderShop() {
    el.balance.textContent = save.coins;
    const scroll = el.shopBody.scrollTop;
    el.shopBody.innerHTML = '';
    for (const sec of SECTIONS) {
      el.shopBody.insertAdjacentHTML('beforeend', `<h3>${sec.title}${sec.note ? ` <small>${sec.note}</small>` : ''}</h3>`);
      const grid = document.createElement('div');
      grid.className = 'grid';
      el.shopBody.appendChild(grid);
      if (sec.winter) grid.classList.add('winter');
      if (sec.candy) grid.classList.add('candy');
      if (sec.water) grid.classList.add('water');
      const items = SHOP.filter((i) => (sec.winter ? i.winter : sec.candy ? i.candy : sec.water ? i.water
        : i.kind === sec.kind && !i.winter && !i.candy && !i.water));
      for (const it of items) {
        const locked = (it.winter && !save.winter) || (it.candy && !save.candy) || (it.water && !save.water);
        const card = document.createElement('div');
        card.className = 'card';
        card.dataset.id = it.id;
        const cv = document.createElement('canvas');
        cv.width = 144; cv.height = 144;
        card.appendChild(cv);
        const owned = !!save.owned[it.id];
        const equipped = it.kind !== 'boost' && save[it.kind] === it.id;
        if (equipped) card.classList.add('equipped');

        let have = '';
        let btn;
        if (locked) {
          card.classList.add('locked');
          btn = `<button class="btn" disabled>${it.water ? `🌊 ${WATER_AT_M}` : it.candy ? `🍭 ${CANDY_AT_M}` : `❄ ${WINTER_AT_M}`} м</button>`;
          have = `${coinLabel(it.price)}`;
        } else if (it.kind === 'boost' || !owned) {
          if (it.kind === 'boost' && save.inv[it.id] > 0) {
            have = it.id === 'stilts' ? `Осталось забегов: ${save.inv[it.id]}` : `Есть: ${save.inv[it.id]}`;
          }
          btn = `<button class="btn primary" data-act="buy" data-id="${it.id}" ${save.coins < it.price ? 'disabled' : ''}>${coinLabel(it.price)}</button>`;
        } else {
          have = equipped ? 'Надето' : 'Куплено';
          btn = `<button class="btn ${equipped ? '' : 'green'}" data-act="wear" data-id="${it.id}">${equipped ? 'Снять' : 'Надеть'}</button>`;
        }
        card.insertAdjacentHTML('beforeend',
          `<div class="name">${it.name}</div><div class="desc">${it.desc}</div><div class="have">${have}</div>${btn}`);
        grid.appendChild(card);
        paintItemIcon(cv, it);
      }
    }
    el.shopBody.scrollTop = scroll;
    paintPreview();
  }

  function flashCard(id) {
    const card = document.querySelector(`.card[data-id="${id}"]`);
    if (card) { card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash'); }
  }

  function buy(id) {
    const it = SHOP.find((i) => i.id === id);
    if (!it || save.coins < it.price || (it.winter && !save.winter) || (it.candy && !save.candy) || (it.water && !save.water)) { sfx.nope(); return; }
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
    el.pauseButtons.classList.toggle('hidden', state !== 'paused');
    el.shop.classList.toggle('hidden', state !== 'shop');
  }

  // ---------- Главный цикл ----------
  function render() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-6, 6) * shake / 0.3, rand(-6, 6) * shake / 0.3);
    const dy = camDY; // камера опускается под воду вместе с бобром
    ctx.translate(view.x, view.y - dy * view.k);
    ctx.scale(view.k, view.k);
    VT += dy; VB += dy;
    drawBackground();
    if (shore) { // за линией берега земли нет — там море
      ctx.save(); ctx.beginPath();
      ctx.rect(VL - 50, VT - 50, Math.max(0, shore.x - VL + 50), VB - VT + 100); ctx.clip();
    }
    drawGround();
    if (shore) { ctx.restore(); drawBeach(); }
    drawCandyFloor();
    drawWaterFloor();
    drawPlatforms();
    drawObstacles();
    drawCoins();
    drawShadow();
    if (state !== 'over' && state !== 'shop') drawPlayer();
    drawParticles();
    if (shore) drawSeaFront();
    ctx.restore();
    VT -= dy; VB -= dy;
    drawSnowfall();
    if (diveFade > 0) { ctx.fillStyle = `rgba(16, 84, 140, ${diveFade})`; ctx.fillRect(0, 0, SW, SH); }
    if (state === 'shop') { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, SW, SH); }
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
    musicTick();
    if (state === 'shop' && save.hat === 'propeller') paintPreview();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Отладка из консоли: JB.addCoins(500)
  window.JB = {
    addCoins(n) { save.coins += n; writeSave(); if (state === 'shop') renderShop(); return save.coins; },
    setMeters(m) { dist = m * PX_PER_METER; return m; },
    shore() { return shore && { x: Math.round(shore.x), dive: shore.dive, fade: shore.fade, camDY: Math.round(camDY) }; },
    chunk(type) { spawnChunk(type); return type; },
    obstacle(type, x = W - 200) { addObstacle(type, x); return obstacles.length; },
    plats() { spawnChunk('plats'); return platforms.length; },
    platList() { return platforms.map((p) => ({ x: Math.round(p.x), y: p.y, w: Math.round(p.w) })); },
    unlockAll() { save.winter = true; save.candy = true; save.water = true; writeSave(); if (state === 'shop') renderShop(); return 'ok'; },
    info() { return { state, zone, candyBlend, waterBlend, y: Math.round(beaver.y), onPlat: !!beaver.plat, speed: Math.round(speed), meters: Math.floor(dist / PX_PER_METER), music: mus.track, run: { ...run } }; },
  };
})();
