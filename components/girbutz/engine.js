import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export function startGirbutz({ mount, sceneUrl = '/girbutz/scene.json' }) {
  // Everything started below (timers, listeners, the render loop) is recorded so
  // stop() can undo it when the page is left.
  let alive = true, raf = 0;
  const disposers = [];
  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); if (alive) fn(); }, ms);
    timers.add(id);
    return id;
  };
  const every = (fn, ms) => {
    const id = setInterval(() => { if (alive) fn(); }, ms);
    disposers.push(() => clearInterval(id));
  };
  const listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    disposers.push(() => target.removeEventListener(type, fn, opts));
  };
  // true = testing shortcut: 100k coins and every item unlocked. Off for real play.
  const DEV_UNLOCK = false;

  const VERSION = '2.1';
  const PER_LEVEL = 50, COINS_PER_LEVEL = 100;
  const RANKS = ['בטלן מתחיל', 'מגרבץ חובב', 'מגרבץ מקצועי', 'אלוף הספה', 'מאסטר הסלון', 'מלך הגירבוץ', 'אגדת התחתונים', 'סופר־מגרבץ', 'חצי־אל גירבוץ', 'אל הגירבוץ', 'גירבוץ קוסמי', 'אין־סוף גירבוץ', 'מלך־על הגירבוץ', 'אלוף היקום', 'גירבוץ בינלאומי', 'גירבוץ נצחי'];
  const LINES = ['אההה… זה החיים', 'עוד קצת שמאלה…', 'אל תפריעו לי', 'יום עבודה קשה', 'מי צריך חדר כושר', 'הספה הזאת זה הבית שלי'];
  const IDLE_LINES = ['נו… מגרד לי!', 'הלו? יש שם מישהו?', 'למה הפסקת?'];

  // ---------- catalog ----------
  const CATALOG = {
    char: { title: 'דמויות', items: [
      { id: 'oren', name: 'אורן ⭐', ico: '🧔', price: 0, desc: 'הכוכב של הסלון' },
      { id: 'shmulik', name: 'שמוליק', ico: '👨‍🦲', price: 200, desc: 'שפם, גופייה וכרס' },
      { id: 'saba', name: 'סבא יעקב', ico: '👴', price: 300, desc: 'ותיק הספות' },
      { id: 'tzachi', name: 'צחי השרירן', ico: '💪', price: 500, desc: 'גם שרירים צריכים מנוחה' },
      { id: 'alien', name: 'חייזר', ico: '👽', price: 800, desc: 'בא מרחוק בשביל הספה' },
      { id: 'lihu', name: 'ליהו 💥', ico: '😎', price: 900, desc: 'הכי חזק: ‎+2 לכל גירבוץ', bonus: 2 },
      { id: 'baby', name: 'תינוק', ico: '👶', price: 600, desc: 'עם מוצץ', scale: 0.72 },
      { id: 'chef', name: 'השף', ico: '🧑‍🍳', price: 400, desc: 'מהמטבח לספה' },
      { id: 'king', name: 'המלך', ico: '👑', price: 1200, desc: 'כתר, זקן ושרשרת', bonus: 1 },
      { id: 'pm', name: 'ראש הממשלה', ico: '🎩', price: 1500, desc: 'סרט וגביע (דמות מומצאת)', bonus: 1 },
      { id: 'grandma', name: 'סבתא', ico: '👵', price: 500, desc: 'קוקו ומשקפיים' },
      { id: 'cowboy', name: 'הקאובוי', ico: '🤠', price: 700, desc: 'עם מגבעת' },
      { id: 'clown', name: 'ליצן', ico: '🤡', price: 800, desc: 'אף אדום ושיער צבעוני' },
      { id: 'robot', name: 'רובוט', ico: '🤖', price: 1000, desc: 'מתכת ואנטנה', bonus: 1 },
      { id: 'ninja', name: 'נינג׳ה', ico: '🥷', price: 1300, desc: 'מסכה שחורה', bonus: 2 },
      { id: 'ari', name: 'ארי לסרי', ico: '😎', price: 1800, desc: 'סקין נדיר', bonus: 1 },
      { id: 'eli', name: 'אלי שור', ico: '💪', price: 2200, desc: 'סקין נדיר מאוד', bonus: 2 },
      { id: 'yotam', name: 'יותם רז 👑', ico: '🌟', price: 4000, desc: 'הסקין הכי נדיר במשחק!', bonus: 3 },
    ] },
    undies: { title: 'תחתונים', items: [
      { id: 'hero', name: 'גיבור־על', ico: '🦸', price: 0, desc: 'כחול־אדום עם סמל', main: 0x0d38bf, band: 0xd10d0f },
      { id: 'kitty', name: 'חתלתולה', ico: '🐱', price: 100, desc: 'ורוד עם חתולה ופפיון', main: 0xff8fb8, band: 0xffffff },
      { id: 'dots', name: 'נקודות', ico: '🔴', price: 200, desc: 'לבן עם נקודות אדומות', main: 0xf4f4f4, band: 0xd10d0f },
      { id: 'shawarma', name: 'שווארמה', ico: '🌯', price: 400, desc: 'פיתה שווארמה על החזית', main: 0xe8c88a, band: 0x7a4a1e },
      { id: 'gold', name: 'זהב טהור', ico: '🥇', price: 800, desc: 'למי שהגיע רחוק', main: 0xffb833, band: 0xfff2b0, metal: 0.35 },
      { id: 'camo', name: 'תחתוני צבא', ico: '🪖', price: 300, desc: 'הסוואה', main: 0x5a6b3a, band: 0x3a4426 },
      { id: 'flag', name: 'כחול־לבן', ico: '🔵', price: 450, desc: 'דגל', main: 0x1a4ad0, band: 0xf4f4f4 },
      { id: 'galaxy', name: 'גלקסי', ico: '🌌', price: 900, desc: 'מהחלל', main: 0x2a1a5a, band: 0x8a3aff },
      { id: 'neon', name: 'ניאון', ico: '💚', price: 1100, desc: 'זוהר בחושך', main: 0x10ff6a, band: 0x00c070, metal: 0.2 },
      { id: 'lava', name: 'לבה', ico: '🌋', price: 600, desc: 'אש וגופרית', main: 0xff4a10, band: 0x7a1500 },
      { id: 'ice', name: 'קרח', ico: '🧊', price: 600, desc: 'קפוא', main: 0x8ad8ff, band: 0xffffff, metal: 0.2 },
      { id: 'leopard', name: 'מנומר', ico: '🐆', price: 700, desc: 'פראי', main: 0xd8a24a, band: 0x5a3a16 },
      { id: 'checker', name: 'משבצות', ico: '🏁', price: 500, desc: 'שחור־לבן', main: 0x111111, band: 0xf4f4f4 },
      { id: 'diamond', name: 'יהלום זוכים', ico: '💎', price: -1, desc: 'רק לזוכי ההגרלה היומית!', main: 0x9adcff, band: 0xffffff, metal: 0.6, raffle: true },
    ] },
    stick: { title: 'מקלות גירבוץ', items: [
      { id: 'none', name: 'ביד', ico: '✋', price: 0, desc: 'כמו פעם' },
      { id: 'wood', name: 'מקל עץ', ico: '🥢', price: 150, desc: '‎+1 לכל גירבוץ', bonus: 1 },
      { id: 'gold', name: 'מקל זהב', ico: '🏆', price: 500, desc: '‎+2 לכל גירבוץ', bonus: 2 },
      { id: 'robo', name: 'זרוע רובוטית', ico: '🦾', price: 900, desc: '‎+4 לכל גירבוץ', bonus: 4 },
      { id: 'foam', name: 'אצבע ענק', ico: '👆', price: 700, desc: '‎+3 לכל גירבוץ', bonus: 3 },
    ] },
    pose: { title: 'תנוחות', items: [
      { id: 'classic', name: 'קלאסית', ico: '🛋️', price: 0, desc: 'ישיבה עם פחית ביד' },
      { id: 'stretch', name: 'המתוח', ico: '😎', price: 200, desc: 'רגליים קדימה, יד מאחורי הראש' },
      { id: 'lying', name: 'שכיבת מלך', ico: '🛌', price: 300, desc: 'שרוע על כל הספה' },
      { id: 'double', name: 'דאבל', ico: '🙌', price: 400, desc: 'שתי ידיים: כל לחיצה שווה 2', mult: 2 },
      { id: 'perch', name: 'הסקרן', ico: '🧐', price: 250, desc: 'רכון קדימה' },
      { id: 'lean', name: 'הנשיא', ico: '🕶️', price: 350, desc: 'שעון לאחור' },
      { id: 'criss', name: 'רגל על רגל', ico: '🦵', price: 300, desc: 'בנחת מוחלטת' },
    ] },
    clothes: { title: 'בגדים', items: [
      { id: 'default', name: 'מקורי', ico: '👕', price: 0, desc: 'הגופייה המקורית', color: null },
      { id: 'red', name: 'גופייה אדומה', ico: '🔴', price: 100, desc: 'אדום בוער', color: 0xcc2222 },
      { id: 'blue', name: 'גופייה כחולה', ico: '🔵', price: 100, desc: 'כחול קריר', color: 0x2255cc },
      { id: 'black', name: 'גופייה שחורה', ico: '⚫', price: 150, desc: 'תמיד מתאים', color: 0x1a1a1a },
      { id: 'green', name: 'גופייה ירוקה', ico: '🟢', price: 150, desc: 'ירוק דשא', color: 0x228b44 },
      { id: 'pink', name: 'גופייה ורודה', ico: '🩷', price: 200, desc: 'ורוד בוטה', color: 0xff6fae },
      { id: 'gold', name: 'גופיית זהב', ico: '🟡', price: 500, desc: 'לאלופים', color: 0xffc83a },
      { id: 'purple', name: 'גופייה סגולה', ico: '🟣', price: 250, desc: 'מלכותי', color: 0x8a3aff },
      { id: 'orange', name: 'גופייה כתומה', ico: '🟠', price: 250, desc: 'בוהק', color: 0xff7a1a },
      { id: 'cyan', name: 'גופיית טורקיז', ico: '🩵', price: 300, desc: 'קריר', color: 0x18c0d0 },
      { id: 'navy', name: 'גופייה כחול כהה', ico: '🔷', price: 300, desc: 'אלגנטי', color: 0x14306a },
      { id: 'maroon', name: 'גופייה בורדו', ico: '🟥', price: 300, desc: 'יין', color: 0x7a1530 },
      { id: 'teal', name: 'גופייה טורקיז כהה', ico: '🟩', price: 350, desc: 'עמוק', color: 0x12786e },
    ] },
    couch: { title: 'ספות', items: [
      { id: 'brown', name: 'ספה חומה', ico: '🟫', price: 0, desc: 'הישנה והטובה' },
      { id: 'pink', name: 'ספה ורודה', ico: '🌸', price: 300, desc: 'רכה כמו ענן' },
      { id: 'gamer', name: 'ספת גיימרים', ico: '🎮', price: 400, desc: 'שחורה עם ניאון ירוק' },
      { id: 'royal', name: 'ספת מלכים', ico: '👑', price: 700, desc: 'סגול וזהב' },
      { id: 'leather', name: 'ספת עור', ico: '🖤', price: 500, desc: 'שחורה מהודרת' },
      { id: 'cloud', name: 'ספת ענן', ico: '☁️', price: 600, desc: 'לבנה ורכה' },
      { id: 'rainbow', name: 'ספת קשת', ico: '🌈', price: 800, desc: 'כל הצבעים' },
      { id: 'flower', name: 'ספת פרחים', ico: '🌻', price: 450, desc: 'ירוקה עם פרח' },
      { id: 'camo', name: 'ספת צבא', ico: '🪖', price: 650, desc: 'הסוואה' },
    ] },
    tv: { title: 'טלוויזיה', items: [
      { id: 'none', name: 'בלי טלוויזיה', ico: '🚫', price: 0, desc: 'שקט בסלון' },
      { id: 'old', name: 'טלוויזיה ישנה', ico: '📺', price: 200, desc: 'גירבוץ אוטומטי כל 3 שניות', every: 3 },
      { id: 'plasma', name: 'פלזמה ענקית', ico: '🖥️', price: 600, desc: 'גירבוץ אוטומטי כל שנייה', every: 1 },
    ] },
    place: { title: 'מקומות', items: [
      { id: 'living', name: 'הסלון', ico: '🏠', price: 0, desc: 'בית זה בית' },
      { id: 'class', name: 'הכיתה', ico: '🏫', price: 1000, desc: 'השלב האחרון: הספה על השולחן, עם כדורסל' },
    ] },
  };
  const findItem = (cat, id) => CATALOG[cat].items.find((i) => i.id === id);
  const MISSIONS = [
    { id: 'm1', name: '🥄 מתלמד גירבוץ', desc: 'גרבץ 200 פעמים', stat: 'scratch', goal: 200, reward: 150 },
    { id: 'm2', name: '💪 מגרבץ רציני', desc: 'גרבץ 1000 פעמים', stat: 'scratch', goal: 1000, reward: 400 },
    { id: 'm3', name: '🏃 בורח זריז', desc: 'ברח 300 מטר בבריחה אחת', stat: 'meters', goal: 300, reward: 300 },
    { id: 'm4', name: '🚓 אויב המשטרה', desc: 'ברח 800 מטר בבריחה אחת', stat: 'meters', goal: 800, reward: 600 },
    { id: 'm5', name: '🛒 קניין', desc: 'קנה 4 פריטים בחנות', stat: 'bought', goal: 4, reward: 250 },
    { id: 'm6', name: '🥷 גירבוץ חשאי', desc: 'נקה 3 חדרים במצב בסתר', stat: 'sneakBest', goal: 3, reward: 350 },
    { id: 'm7', name: '🥊 מלך המכות', desc: 'הפל 30 ערסים במצב מכות', stat: 'fightKos', goal: 30, reward: 500 },
    { id: 'm8', name: '🏭 מכונת גירבוץ', desc: 'גרבץ 5000 פעמים', stat: 'scratch', goal: 5000, reward: 1500 },
    { id: 'm9', name: '🥊 מחסל ערסים', desc: 'הפל 100 ערסים', stat: 'fightKos', goal: 100, reward: 1200 },
    { id: 'm10', name: '🏃 מרתוניסט', desc: 'ברח 2000 מטר בבריחה אחת', stat: 'meters', goal: 2000, reward: 1000 },
    { id: 'm11', name: '🛍️ אספן', desc: 'קנה 15 פריטים', stat: 'bought', goal: 15, reward: 1200 },
    { id: 'super', name: '🏆 סופר אלוף הגירבוץ', desc: 'השלם את כל המשימות', special: true, reward: 1000 },
  ];

  // ---------- state ----------
  const state = { score: 0, coins: 0, best: 0, owned: {}, equip: {}, stats: { scratch: 0, meters: 0, runs: 0, bought: 0, sneakBest: 0, fightKos: 0 }, claimed: {} };
  for (const cat in CATALOG) { state.owned[cat] = [CATALOG[cat].items[0].id]; state.equip[cat] = CATALOG[cat].items[0].id; }
  try {
    const saved = JSON.parse(localStorage.getItem('girbutzSave') || 'null');
    if (saved) {
      state.score = +saved.score || 0; state.coins = +saved.coins || 0; state.best = +saved.best || 0;
      for (const cat in CATALOG) {
        for (const id of saved.owned?.[cat] || []) if (findItem(cat, id) && !state.owned[cat].includes(id)) state.owned[cat].push(id);
        if (state.owned[cat].includes(saved.equip?.[cat])) state.equip[cat] = saved.equip[cat];
      }
      Object.assign(state.stats, saved.stats || {});
      state.claimed = saved.claimed || {};
    }
  } catch {}
  function save() { try { localStorage.setItem('girbutzSave', JSON.stringify(state)); } catch {} if (typeof saveAccountSoon === 'function') saveAccountSoon(); }
  function grantAll() {
    if (!DEV_UNLOCK) return;
    state.coins = Math.max(state.coins || 0, 100000);
    for (const cat in CATALOG) for (const it of CATALOG[cat].items) if (!state.owned[cat].includes(it.id)) state.owned[cat].push(it.id);
  }
  grantAll();

  const $ = (id) => mount.querySelector('#' + id);
  const canvas = $('c');
  let chill = 0, scratchT = 0, lastScratch = 0, idleSaid = false, muted = false, autoT = 0, lastVoice = 0;
  let combo = 0, comboExpiry = 0, comboMult = 1;

  // ---------- three ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b1410);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);

  const hemi2 = new THREE.HemisphereLight(0xfff1dc, 0x4a3524, 0.7);
  scene.add(hemi2);
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.3);
  sun.position.set(-2.5, 4.5, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3, bottom: -1, near: 0.5, far: 14 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 0.9);     // cool rim light for depth
  rim.position.set(3.5, 2.5, -4);
  scene.add(rim);
  // image-based lighting for soft, realistic reflections on every material
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environmentIntensity = 0.55;
  } catch (e) { /* older three: skip IBL */ }
  const lamp = new THREE.PointLight(0xffb060, 3, 4);
  lamp.position.set(1.9, 1.2, -0.3);
  scene.add(lamp);
  const tvLight = new THREE.PointLight(0x7fd0ff, 0, 5);
  scene.add(tvLight);

  // ---------- high-quality render pipeline (SSAO + bloom) ----------
  let hiGfx = true;
  try { const g = localStorage.getItem('girbutzGfx'); hiGfx = g === null ? !matchMedia('(pointer: coarse)').matches : g === '1'; } catch { hiGfx = true; }
  let composer = null, ssaoPass = null, bloomPass = null;
  function buildComposer() {
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      ssaoPass = new SSAOPass(scene, camera, innerWidth, innerHeight);
      ssaoPass.kernelRadius = 0.4; ssaoPass.minDistance = 0.0015; ssaoPass.maxDistance = 0.08;
      composer.addPass(ssaoPass);
      bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.12, 0.35, 1.2);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch (e) { composer = null; hiGfx = false; }
  }
  buildComposer();

  // TV picture: a tiny football match drawn on a canvas
  const tvCanvas = document.createElement('canvas');
  tvCanvas.width = 128; tvCanvas.height = 72;
  const tvCtx = tvCanvas.getContext('2d');
  const tvTex = new THREE.CanvasTexture(tvCanvas);
  tvTex.colorSpace = THREE.SRGBColorSpace;
  const tvMat = new THREE.MeshBasicMaterial({ map: tvTex });
  const TV_CHANNELS = ['⚽ ספורט', '📺 קרטון', '📰 חדשות', '🌅 טבע', '📊 מוזיקה', '❄️ שלג'];
  let tvChannel = 0;
  try { tvChannel = +localStorage.getItem('girbutzTvCh') || 0; } catch {}
  function drawTV(t) {
    const c = tvCtx, W = 128, H = 72;
    const ch = tvChannel % TV_CHANNELS.length;
    if (ch === 0) {                                   // football
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#2f9e44' : '#37b24d'; c.fillRect(i * 16, 0, 16, H); }
      c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.strokeRect(3, 3, 122, 66);
      c.beginPath(); c.moveTo(64, 3); c.lineTo(64, 69); c.stroke();
      c.beginPath(); c.arc(64, 36, 10, 0, 7); c.stroke();
      for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#e03131' : '#1c7ed6'; c.fillRect(64 + Math.sin(t * 0.7 + i * 1.9) * 50 - 2, 36 + Math.cos(t * 0.9 + i * 2.7) * 26 - 3, 4, 6); }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(64 + Math.sin(t * 1.3) * 52, 36 + Math.sin(t * 2.1) * 24, 2.2, 0, 7); c.fill();
    } else if (ch === 1) {                            // cartoon: bouncing smiley
      c.fillStyle = '#7cc6ff'; c.fillRect(0, 0, W, H);
      const bx = 64 + Math.sin(t * 2) * 36, by = 44 - Math.abs(Math.sin(t * 4)) * 22;
      c.fillStyle = '#ffd43b'; c.beginPath(); c.arc(bx, by, 14, 0, 7); c.fill();
      c.fillStyle = '#222'; c.beginPath(); c.arc(bx - 5, by - 3, 2, 0, 7); c.arc(bx + 5, by - 3, 2, 0, 7); c.fill();
      c.strokeStyle = '#222'; c.lineWidth = 2; c.beginPath(); c.arc(bx, by + 2, 7, 0.2, Math.PI - 0.2); c.stroke();
    } else if (ch === 2) {                            // news: anchor + ticker
      c.fillStyle = '#1b2a4a'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#d9c2a3'; c.beginPath(); c.arc(44, 40, 13, 0, 7); c.fill();
      c.fillStyle = '#333'; c.fillRect(31, 46, 26, 26);
      c.fillStyle = '#c92a2a'; c.fillRect(70, 20, 46, 28);
      c.fillStyle = '#fff'; for (let i = 0; i < 3; i++) c.fillRect(74, 26 + i * 7, 38 - i * 8, 3);
      c.fillStyle = '#e03131'; c.fillRect(0, 60, W, 12);
      c.fillStyle = '#fff'; const tx = (W - (t * 40) % (W + 60));
      for (let i = 0; i < 6; i++) c.fillRect(tx + i * 20, 64, 12, 4);
    } else if (ch === 3) {                            // nature
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8fd0ff'); g.addColorStop(1, '#e7f6ff');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffdf5a'; c.beginPath(); c.arc(100, 20, 10, 0, 7); c.fill();
      c.fillStyle = '#6ab04c'; c.beginPath(); c.moveTo(0, 72); c.quadraticCurveTo(64, 40, 128, 72); c.fill();
      c.strokeStyle = '#333'; c.lineWidth = 1.5; const bx = (t * 20) % 140 - 10;
      c.beginPath(); c.arc(bx, 22, 4, 2.6, 4.2); c.arc(bx + 7, 22, 4, 5.2, 6.8); c.stroke();
    } else if (ch === 4) {                            // music equalizer
      c.fillStyle = '#120a1e'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) { const h = 8 + (Math.sin(t * 6 + i) * 0.5 + 0.5) * 56; c.fillStyle = `hsl(${(i * 22 + t * 60) % 360},90%,60%)`; c.fillRect(4 + i * 7.6, H - h, 6, h); }
    } else {                                          // static noise
      const img = c.getImageData(0, 0, W, H), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      c.putImageData(img, 0, 0);
    }
    tvTex.needsUpdate = true;
  }

  const nodes = {};
  let poses = {}, ready = false, brief = {}, char = null, pose = null;
  const SEGS = ['Torso', 'ThighR', 'ThighL', 'ShinR', 'ShinL', 'UpperArmR', 'UpperArmL', 'ForearmR', 'ForearmL'];
  const qTmp = new THREE.Quaternion(), qWob = new THREE.Quaternion(), vTmp = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
  const pTmp = new THREE.Vector3(), qTmp2 = new THREE.Quaternion();

  function onLoad(gltf) {
    if (!alive) return;
    gltf.scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        if (o.material.name === 'BriefsMain') brief.main = o.material;
        if (o.material.name === 'BriefsBand') brief.band = o.material;
        if (o.material.name === 'Screen') { o.material = tvMat; o.castShadow = false; }
      }
      nodes[o.name] = o;
    });
    for (const n of ['Wall', 'Floor', 'ClassWall', 'ClassFloor']) nodes[n].castShadow = false;
    poses = JSON.parse(nodes.PoseData.userData.poses);
    for (const it of CATALOG.undies.items) if (nodes[`cop_Emblem_${it.id}`]) nodes[`cop_Emblem_${it.id}`].visible = false;
    nodes.cop_Can.visible = false; nodes.cop_Root.visible = false;
    for (const n in nodes) if (/^(Run_Ground|Run_Building\d|Run_Tree|Run_Coin|Obs_[A-Za-z]+\d?|NPC_[a-z0-9]+_Root|SneakRoom_[a-z]+|FightRoom_[a-z]+|KeterChair)$/.test(n)) nodes[n].visible = false;
    scene.add(gltf.scene);
    buildRunWorld();
    ready = true;
    applyEquip(true);
    resize();
    $('loading').remove();
    initOnline();
  }
  const onErr = (e) => { $('loading').textContent = 'שגיאה בטעינת הסצנה'; console.error(e); };
  fetch(sceneUrl).then((r) => r.json()).then(async ({ glbGz }) => {
    const gz = Uint8Array.from(atob(glbGz), (c) => c.charCodeAt(0));
    const buf = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    new GLTFLoader().parse(buf, '', onLoad, onErr);
  }).catch(onErr);

  function applyEquip(snap) {
    if (!ready) return;
    const eq = state.equip;
    for (const it of CATALOG.char.items) nodes[`${it.id}_Root`].visible = it.id === eq.char;
    const home = !run.active && !sneak.active && !fight.active;
    for (const it of CATALOG.couch.items) nodes[`Couch_${it.id}`].visible = home && it.id === eq.couch;
    for (const it of CATALOG.tv.items) if (it.id !== 'none') nodes[`TV_${it.id}`].visible = home && it.id === eq.tv;
    nodes.Room.visible = home && eq.place === 'living';
    nodes.Classroom.visible = home && eq.place === 'class';
    lamp.visible = home && eq.place === 'living';
    char = eq.char;
    const u = findItem('undies', eq.undies);
    brief.main.color.setHex(u.main, THREE.SRGBColorSpace); brief.band.color.setHex(u.band, THREE.SRGBColorSpace);
    brief.main.metalness = brief.band.metalness = u.metal || 0;
    brief.main.roughness = brief.band.roughness = u.metal ? 0.3 : 0.8;
    for (const it of CATALOG.undies.items) {
      const e = nodes[`${char}_Emblem_${it.id}`];
      if (e) e.visible = it.id === eq.undies;
    }
    pose = run.active ? poses.run0 : fight.active ? poses.fstance : poses[eq.pose];
    if (sneak.active) nodes.SneakRoom_super && showSneakRoom();
    if (fight.active) showFightRoom();
    nodes[`${char}_Can`].visible = pose.can;
    const root = nodes[`${char}_Root`];
    root.scale.setScalar(findItem('char', eq.char).scale || 1);
    const clo = findItem('clothes', eq.clothes);
    root.traverse((o) => {
      if (o.isMesh && o.material && /Shirt$/.test(o.material.name)) {
        if (o.material.userData.orig === undefined) o.material.userData.orig = o.material.color.getHex();
        o.material.color.setHex(clo && clo.color != null ? clo.color : o.material.userData.orig, THREE.SRGBColorSpace);
      }
    });
    if (!run.active) { root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); }
    // the scratching stick hangs on the arm that scratches
    for (const it of CATALOG.stick.items) if (it.id !== 'none') {
      const st = nodes[`Stick_${it.id}`];
      st.visible = it.id === eq.stick && !run.active && !fight.active;
      if (st.visible && pose.scratch[0]) nodes[`${char}_Forearm${pose.scratch[0]}`].add(st);
    }
    if (snap) setPose(char, pose, pose, 0, 1, 0);
    placeTV();
  }

  function placeTV() {
    const id = state.equip.tv;
    if (!ready || id === 'none' || run.active || sneak.active || fight.active) { tvLight.intensity = 0; return; }
    // stand it in the left foreground, just inside the visible area (on the table edge in the classroom)
    const tv = nodes[`TV_${id}`], wide = camera.aspect > 1.15, onTable = state.equip.place === 'class';
    const z = onTable ? 1.2 : (wide ? 1.4 : 2.25), sc = (id === 'plasma' ? 0.55 : 0.8) * (onTable && !wide ? 0.8 : 1);
    const halfW = (camera.userData.dist - z) * Math.tan(THREE.MathUtils.degToRad(20)) * camera.aspect;
    tv.position.set(-Math.min(Math.max(0.55, halfW - 0.5), onTable ? 1.35 : 2.4), 0, z);
    tv.rotation.set(0, 0.85, 0); tv.scale.setScalar(sc);
    tvLight.position.set(tv.position.x + 0.6, 1, tv.position.z + 0.4);
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    if (composer) { composer.setSize(w, h); if (ssaoPass) ssaoPass.setSize(w, h); if (bloomPass) bloomPass.setSize(w, h); }
    camera.aspect = w / h;
    // keep the whole couch in frame on narrow (portrait) screens
    camera.userData.dist = Math.max(4.6, 2.5 / Math.tan(THREE.MathUtils.degToRad(20)) / camera.aspect * 0.52);
    camera.userData.lookY = camera.aspect > 1 ? 1.4 : 1.0;
    camera.updateProjectionMatrix();
    placeTV();
  }
  listen(window, 'resize', resize);
  resize();

  // ---------- confetti ----------
  const CONF = 160;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.08), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF);
  confetti.frustumCulled = false;
  confetti.visible = false;
  scene.add(confetti);
  const confP = Array.from({ length: CONF }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, s: 0 }));
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let confLife = 0;
  function burst() {
    confLife = 3;
    confetti.visible = true;
    confP.forEach((c, i) => {
      c.p.set((Math.random() - 0.5) * 0.6, 1.6, 0.3);
      c.v.set((Math.random() - 0.5) * 4, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 2 + 0.6);
      c.r = Math.random() * 6; c.s = (Math.random() - 0.5) * 14;
      confetti.setColorAt(i, col.setHSL(Math.random(), 0.9, 0.55));
    });
    confetti.instanceColor.needsUpdate = true;
  }

  // ---------- juice: sparks, screen shake, bloom flare, flying coins, hit flash ----------
  const SPARKS = 180;
  function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.3, 'rgba(255,240,200,0.6)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const sparkMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.1, 0.1),
    new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    SPARKS
  );
  sparkMesh.frustumCulled = false;
  sparkMesh.visible = false;
  scene.add(sparkMesh);
  const sparkP = Array.from({ length: SPARKS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 1 }));
  const sparkDummy = new THREE.Object3D();
  const sparkOrigin = new THREE.Vector3(), sparkJitter = new THREE.Vector3(), sparkCol = new THREE.Color();
  let sparkIdx = 0, bloomKick = 0, shakeAmt = 0;
  // glints that spray off the scratching forearm
  function spawnSparks(n = 6) {
    if (!ready) return;
    const arm = nodes[`${char}_Forearm${(pose && pose.scratch && pose.scratch[0]) || 'R'}`] || nodes[`${char}_Torso`];
    if (!arm) return;
    arm.getWorldPosition(sparkOrigin);
    for (let i = 0; i < n; i++) {
      const idx = sparkIdx;
      sparkIdx = (sparkIdx + 1) % SPARKS;
      const s = sparkP[idx];
      s.p.copy(sparkOrigin).add(sparkJitter.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3));
      s.v.set((Math.random() - 0.5) * 1.8, 0.7 + Math.random() * 1.6, 0.5 + Math.random() * 1.2);
      s.life = s.max = 0.4 + Math.random() * 0.45;
      s.size = 0.5 + Math.random() * 0.9;
      sparkMesh.setColorAt(idx, sparkCol.setHSL(0.07 + Math.random() * 0.08, 1, 0.6 + Math.random() * 0.2));
    }
    sparkMesh.instanceColor.needsUpdate = true;
    sparkMesh.visible = true;
  }
  function updateSparks(dt) {
    if (!sparkMesh.visible) return;
    let live = 0;
    for (let i = 0; i < SPARKS; i++) {
      const s = sparkP[i];
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 4 * dt;
        s.v.multiplyScalar(1 - dt * 1.6);
        s.p.addScaledVector(s.v, dt);
        live++;
      }
      const k = s.life > 0 ? (s.life / s.max) * s.size : 0;   // shrink as they fade
      sparkDummy.position.copy(s.p);
      sparkDummy.rotation.set(0, 0, 0);
      sparkDummy.scale.setScalar(k);
      sparkDummy.updateMatrix();
      sparkMesh.setMatrixAt(i, sparkDummy.matrix);
    }
    sparkMesh.instanceMatrix.needsUpdate = true;
    if (!live) sparkMesh.visible = false;
  }
  // screen shake: the lounge camera jitters and settles
  function shake(amount) { shakeAmt = Math.max(shakeAmt, amount); }
  // red flash over the screen when you get hurt
  function flashHurt() {
    const h = $('hurt');
    if (!h) return;
    h.classList.remove('on');
    void h.offsetWidth;
    h.classList.add('on');
  }
  // coins that arc from the middle of the screen into the coin counter
  function flyCoins(n = 5, fromX = innerWidth / 2, fromY = innerHeight * 0.45) {
    const chip = $('coins');
    if (!chip || !chip.getBoundingClientRect) return;
    const r = chip.getBoundingClientRect();
    const tx = r.left + r.width / 2 - fromX, ty = r.top + r.height / 2 - fromY;
    for (let i = 0; i < Math.min(n, 10); i++) {
      const el = document.createElement('div');
      el.className = 'flyCoin';
      el.textContent = '🪙';
      el.style.left = `${fromX}px`;
      el.style.top = `${fromY}px`;
      mount.appendChild(el);
      const ax = (Math.random() - 0.5) * 140, ay = -40 - Math.random() * 90;
      const anim = el.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0 },
          { transform: `translate(calc(-50% + ${ax}px), calc(-50% + ${ay}px)) scale(1.25)`, opacity: 1, offset: 0.3 },
          { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0.7)`, opacity: 0.6 },
        ],
        { duration: 800 + Math.random() * 250, delay: i * 60, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' }
      );
      anim.onfinish = () => { el.remove(); pop(chip); };
    }
  }

  // ---------- audio ----------
  let ac;
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
    if (ac && ac.state === 'suspended') ac.resume();
    return muted ? null : ac;
  }
  function scratchSound(vol = 0.35) {
    const a = audio(); if (!a) return;
    const len = 0.09, buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) * (i % 180 < 110 ? 1 : 0.15);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 1400; f.Q.value = 1.2;
    const g = a.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(a.destination); src.start();
  }
  let heVoice = null;
  function pickVoice() { try { heVoice = (speechSynthesis.getVoices() || []).find((v) => /he|iw/i.test(v.lang)) || null; } catch {} }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  disposers.push(() => { if (window.speechSynthesis) speechSynthesis.onvoiceschanged = null; });
  function speak(text, who) {
    if (muted || !text) return;
    if (!window.speechSynthesis) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'he-IL'; u.rate = 0.98; u.pitch = who === 'enemy' ? 0.55 : 0.8; u.volume = 1;
      if (heVoice) u.voice = heVoice;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch {}
  }
  let lastEnemyVoice = 0;
  function shoutTaunt(sx, sy, ultra) {
    const tnt = TAUNTS[Math.floor(Math.random() * TAUNTS.length)];
    const el = document.createElement('div'); el.className = 'float';
    el.textContent = ultra ? tnt + '!!!' : tnt;
    el.style.left = `${sx - 14}px`; el.style.top = `${sy - 30}px`;
    el.style.fontSize = ultra ? '34px' : '24px'; el.style.color = ultra ? '#ff5a4a' : '#ffd84a';
    mount.appendChild(el); later(() => el.remove(), 850);
    if (performance.now() - lastEnemyVoice > (ultra ? 900 : 1600)) { lastEnemyVoice = performance.now(); speak(tnt, 'enemy'); }
  }
  function groan() {
    const a = audio(); if (!a) return;
    const t = a.currentTime, o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'sine';
    const base = 95 + Math.random() * 40;
    o.frequency.setValueAtTime(base * 1.3, t); o.frequency.linearRampToValueAtTime(base, t + 0.5);
    o2.frequency.setValueAtTime(base * 2.6, t); o2.frequency.linearRampToValueAtTime(base * 2, t + 0.5);
    f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 3.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(f); o2.connect(f); f.connect(g).connect(a.destination);
    o.start(t); o2.start(t); o.stop(t + 0.65); o2.stop(t + 0.65);
  }
  function tones(list, type = 'triangle', gap = 0.11) {
    const a = audio(); if (!a) return;
    list.forEach((hz, i) => {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * gap;
      o.type = type; o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.4);
    });
  }

  // ---------- UI ----------
  let bubbleTimer;
  function say(text, ms = 1800) {
    const b = $('bubble'); b.textContent = text; b.classList.add('show');
    clearTimeout(bubbleTimer); bubbleTimer = later(() => b.classList.remove('show'), ms);
  }
  function talk(text, ms = 1800) { say(text, ms); speak(text); }
  function rankName() { return RANKS[Math.min(RANKS.length - 1, Math.floor(state.score / PER_LEVEL))]; }
  function updateHud() {
    $('score').textContent = state.score;
    $('rank').textContent = `רמה ${Math.floor(state.score / PER_LEVEL) + 1} · ${rankName()}`;
    $('levelFill').style.width = `${(state.score % PER_LEVEL) / PER_LEVEL * 100}%`;
    $('toCoins').textContent = PER_LEVEL - (state.score % PER_LEVEL);
    $('coinsN').textContent = state.coins;
    $('shopCoins').textContent = `🪙 ${state.coins}`;
    $('best').textContent = `שיא: ${state.best} · גרסה ${VERSION}`;
  }
  function floatText(x, y, txt) {
    const el = document.createElement('div');
    el.className = 'float'; el.textContent = txt;
    el.style.left = `${x - 14}px`; el.style.top = `${y - 30}px`;
    mount.appendChild(el);
    later(() => el.remove(), 800);
  }
  function pop(el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }

  function scratch(x, y, auto = false) {
    if (!ready || life.active) return;
    if (sneak.active && !auto) { sneakScratch(x, y); return; }
    if (fight.active && !auto) { fightPunch(x, y); return; }
    let gain = auto ? 1 : ((run.active ? 1 : findItem('pose', state.equip.pose).mult || 1)
      + (findItem('stick', state.equip.stick).bonus || 0) + (findItem('char', state.equip.char).bonus || 0));
    if (!auto && !run.active && !sneak.active && !fight.active) {
      combo++; comboExpiry = performance.now() + 1600; comboMult = Math.min(5, 1 + Math.floor(combo / 12));
      gain *= comboMult;
    }
    const before = Math.floor(state.score / PER_LEVEL);
    state.score += gain;
    state.best = Math.max(state.best, state.score);
    scratchT = 0.32;
    chill = Math.min(1, chill + (auto ? 0.03 : 0.07));
    if (!auto) { state.stats.scratch++; lastScratch = performance.now(); idleSaid = false; if (!run.active) $('hint').hidden = true; if (navigator.vibrate) navigator.vibrate(8); }
    pop($('score'));
    if (!auto && comboMult > 1) pop($('combo'));
    floatText((x ?? innerWidth / 2) + (Math.random() - 0.5) * 40, y ?? innerHeight * 0.6, `+${gain}`);
    scratchSound(auto ? 0.12 : 0.35);
    if (!run.active && !sneak.active && !fight.active) spawnSparks(auto ? 2 : 6);
    const levels = Math.floor(state.score / PER_LEVEL) - before;
    if (levels > 0) {
      state.coins += levels * COINS_PER_LEVEL;
      const bn = $('banner'); bn.textContent = `+${levels * COINS_PER_LEVEL} 🪙 ${rankName()}!`;
      bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
      pop($('coins')); burst(); shake(0.16); bloomKick = 1; flyCoins(8); tones([392, 523, 659, 784]); talk('אהההההה… 😌', 2400); groan();
      commentate(state.best >= 1000 ? 'milestone' : 'levelup');
    } else if (!auto && !run.active && !sneak.active && performance.now() - lastVoice > 4000 && Math.random() < 0.3) {
      lastVoice = performance.now();
      talk(LINES[Math.floor(Math.random() * LINES.length)]); groan();
    } else if (!auto && Math.random() < 0.14) {
      groan();
    }
    if (state.best > lastSubmitted) submitScoreSoon();
    if (shared.active) { shared.myPulse++; sharedPresence(); }
    save();
    updateHud();
  }

  let down = null;
  listen(canvas, 'pointerdown', (e) => {
    e.preventDefault();
    if (fight.active) { down = { x: e.clientX, y: e.clientY, px: fight.px, pz: fight.pz, moved: false }; return; }
    if (!run.active) return scratch(e.clientX, e.clientY);
    down = { x: e.clientX, y: e.clientY };
  });
  listen(canvas, 'pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (fight.active) {                                    // drag to walk around
      if (Math.hypot(dx, dy) > 12) down.moved = true;
      fight.px = Math.max(-3.4, Math.min(3.4, down.px + dx * 0.013));
      fight.pz = Math.max(-3.0, Math.min(3.2, down.pz + dy * 0.013));
      return;
    }
    if (!run.active) return;                               // run: swipe for lane / jump / slide
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
    down = null;
    if (Math.abs(dx) > Math.abs(dy)) runMove(dx > 0 ? 1 : -1); else if (dy < 0) runJump(); else runSlide();
  });
  listen(canvas, 'pointerup', (e) => {
    if (down && fight.active && !down.moved) fightPunch(e.clientX, e.clientY);
    else if (down && run.active) scratch(e.clientX, e.clientY);
    down = null;
  });
  listen(window, 'keydown', (e) => {
    if (e.target && e.target.closest && e.target.closest('input')) return;  // typing a name, not playing
    if (!$('shop').hidden) { if (e.code === 'Escape') closeShop(); return; }
    if (run.active && !e.repeat) {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') return runMove(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') return runMove(1);
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); return runJump(); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); return runSlide(); }
    }
    if (fight.active) {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { fkeys.add('l'); e.preventDefault(); }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { fkeys.add('r'); e.preventDefault(); }
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') { fkeys.add('u'); e.preventDefault(); }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') { fkeys.add('d'); e.preventDefault(); }
    }
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); scratch(); }
  });
  listen(window, 'keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') fkeys.delete('l');
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') fkeys.delete('r');
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') fkeys.delete('u');
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') fkeys.delete('d');
  });
  listen($('mute'), 'click', (e) => { muted = !muted; e.currentTarget.textContent = muted ? '🔇' : '🔊'; e.currentTarget.blur(); });
  listen($('tvCh'), 'click', (e) => {
    tvChannel = (tvChannel + 1) % TV_CHANNELS.length;
    try { localStorage.setItem('girbutzTvCh', tvChannel); } catch {}
    e.currentTarget.textContent = TV_CHANNELS[tvChannel];
    later(() => { if ($('tvCh')) $('tvCh').textContent = '📺 ערוץ'; }, 1400);
    e.currentTarget.blur();
  });

  // ---------- shop ----------
  let tab = 'char';
  function missionGoal(m) { return m.special ? MISSIONS.filter((x) => !x.special).length : m.goal; }
  function missionProg(m) {
    return m.special ? MISSIONS.filter((x) => !x.special && state.claimed[x.id]).length : Math.min(state.stats[m.stat] || 0, m.goal);
  }
  function missionDone(m) { return missionProg(m) >= missionGoal(m); }
  function claimMission(m) {
    if (state.claimed[m.id] || !missionDone(m)) return;
    state.claimed[m.id] = true; state.coins += m.reward;
    tones([660, 880, 1320, 1760], 'square', 0.08); burst(); flyCoins(5); speak(m.special ? 'סופר אלוף' : 'משימה הושלמה');
    const bn = $('banner'); bn.textContent = m.special ? `🏆 סופר אלוף! +${m.reward} 🪙` : `משימה הושלמה! +${m.reward} 🪙`;
    bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
    save(); renderShop();
  }
  function renderMissions() {
    $('items').replaceChildren(...MISSIONS.map((m) => {
      const prog = missionProg(m), goal = missionGoal(m), done = prog >= goal, claimed = state.claimed[m.id];
      const el = document.createElement('div');
      el.className = 'item' + (claimed ? ' equipped' : '');
      el.innerHTML = `<div class="nm"></div><div class="ds"></div><div class="mbar"><i></i></div>`;
      el.children[0].textContent = m.name; el.children[1].textContent = m.desc;
      el.querySelector('.mbar > i').style.width = `${Math.min(100, prog / goal * 100)}%`;
      const b = document.createElement('button');
      if (claimed) { b.textContent = '✓ הושלם'; b.className = 'eq'; b.disabled = true; }
      else if (done) { b.textContent = `אסוף · 🪙 ${m.reward}`; b.onclick = () => claimMission(m); }
      else { b.textContent = `${prog}/${goal}`; b.className = 'poor'; }
      el.appendChild(b);
      return el;
    }));
  }
  function renderShop() {
    const tabsEl = $('tabs');
    tabsEl.replaceChildren(...Object.entries(CATALOG).map(([cat, c]) => {
      const b = document.createElement('button');
      b.textContent = c.title; b.className = cat === tab ? 'on' : '';
      b.onclick = () => { tab = cat; renderShop(); };
      return b;
    }));
    const mb = document.createElement('button');
    mb.textContent = '🎯 משימות'; mb.className = tab === 'mission' ? 'on' : '';
    mb.onclick = () => { tab = 'mission'; renderShop(); };
    tabsEl.appendChild(mb);
    if (tab === 'mission') { renderMissions(); updateHud(); return; }
    $('items').replaceChildren(...CATALOG[tab].items.map((it) => {
      const owned = state.owned[tab].includes(it.id), eq = state.equip[tab] === it.id;
      const el = document.createElement('div');
      el.className = 'item' + (eq ? ' equipped' : '');
      el.innerHTML = `<div class="ico"></div><div class="nm"></div><div class="ds"></div>`;
      el.children[0].textContent = it.ico; el.children[1].textContent = it.name; el.children[2].textContent = it.desc;
      const b = document.createElement('button');
      if (eq) { b.textContent = '✓ בשימוש'; b.className = 'eq'; b.disabled = true; }
      else if (owned) { b.textContent = 'בחר'; b.className = 'own'; b.onclick = () => equip(tab, it.id); }
      else if (it.raffle) { b.textContent = '🔒 הגרלה בלבד'; b.className = 'poor'; b.onclick = () => tones([180, 140], 'sawtooth', 0.09); }
      else if (state.coins >= it.price) { b.textContent = `קנה · 🪙 ${it.price}`; b.onclick = () => buy(tab, it); }
      else { b.textContent = `🪙 ${it.price}`; b.className = 'poor'; b.onclick = () => tones([180, 140], 'sawtooth', 0.09); }
      el.appendChild(b);
      return el;
    }));
    updateHud();
  }
  function equip(cat, id) {
    state.equip[cat] = id; autoT = 0;
    applyEquip(cat === 'char');
    save(); renderShop();
  }
  function buy(cat, it) {
    if (it.price < 0 || it.raffle) return;
    if (state.coins < it.price || state.owned[cat].includes(it.id)) return;
    state.coins -= it.price; state.owned[cat].push(it.id); state.stats.bought++;
    tones([660, 880, 1320], 'square', 0.07);
    equip(cat, it.id);
  }
  function todayStr() { return new Date().toISOString().slice(0, 10); }
  function refreshDaily() {
    let last = ''; try { last = localStorage.getItem('girbutzDaily') || ''; } catch {}
    const can = last !== todayStr();
    $('dailyBtn').disabled = !can;
    $('dailyBtn').textContent = can ? '🎁 מתנה יומית' : '🎁 חזור מחר';
  }
  function claimDaily() {
    let last = ''; try { last = localStorage.getItem('girbutzDaily') || ''; } catch {}
    if (last === todayStr()) return;
    const reward = 50 + Math.floor(Math.random() * 5) * 50;      // 50..250
    state.coins += reward;
    try { localStorage.setItem('girbutzDaily', todayStr()); } catch {}
    const bn = $('banner'); bn.textContent = `🎁 מתנה יומית: +${reward} 🪙`;
    bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
    tones([523, 659, 784, 1046]); burst(); flyCoins(6);
    save(); updateHud(); refreshDaily(); renderShop();
  }
  function resetProgress() {
    state.score = 0; state.coins = 0; state.best = 0;
    state.stats = { scratch: 0, meters: 0, runs: 0, bought: 0, sneakBest: 0, fightKos: 0 };
    state.claimed = {};
    for (const cat in CATALOG) { state.owned[cat] = [CATALOG[cat].items[0].id]; state.equip[cat] = CATALOG[cat].items[0].id; }
    lastSubmitted = -1;
    grantAll();
    save(); applyEquip(true); updateHud(); renderShop();
  }
  listen($('dailyBtn'), 'click', claimDaily);
  listen($('resetBtn'), 'click', () => { $('confirmWrap').hidden = false; });
  listen($('confirmNo'), 'click', () => { $('confirmWrap').hidden = true; });
  listen($('confirmYes'), 'click', () => { $('confirmWrap').hidden = true; resetProgress(); });
  let autoScratch = false;
  try { autoScratch = localStorage.getItem('girbutzAuto') === '1'; } catch {}
  function refreshAuto() { const b = $('autoBtn'); b.className = autoScratch ? 'on' : ''; b.textContent = autoScratch ? '🤖 אוטו: פעיל' : '🤖 אוטו'; }
  listen($('autoBtn'), 'click', () => {
    autoScratch = !autoScratch;
    try { localStorage.setItem('girbutzAuto', autoScratch ? '1' : '0'); } catch {}
    refreshAuto();
    if (autoScratch) { talk('הרובוט מגרבץ בשבילך! 🤖', 2000); $('hint').hidden = true; }
  });
  // the auto-scratch robot: gentle idle scratching in the lounge modes
  every(() => {
    if (autoScratch && ready && !run.active && !sneak.active && !fight.active) scratch(innerWidth / 2, innerHeight * 0.55, true);
  }, 480);
  function refreshGfx() { const b = $('gfxBtn'); b.className = hiGfx && composer ? 'on' : ''; b.textContent = (hiGfx && composer) ? '✨ גרפיקה: גבוהה' : '✨ גרפיקה: רגילה'; if (!composer) b.disabled = true; }
  listen($('gfxBtn'), 'click', () => {
    if (!composer) return;
    hiGfx = !hiGfx;
    try { localStorage.setItem('girbutzGfx', hiGfx ? '1' : '0'); } catch {}
    refreshGfx();
  });
  function openShop() { $('shop').hidden = false; refreshDaily(); refreshAuto(); refreshGfx(); renderShop(); }
  function closeShop() { $('shop').hidden = true; }
  listen($('shopBtn'), 'click', openShop);
  listen($('shopClose'), 'click', closeShop);
  listen($('shop'), 'pointerdown', (e) => { if (e.target === $('shop')) closeShop(); });
  updateHud();

  // ---------- pose helper: blend two poses onto a character ----------
  function setPose(cid, a, b, f, k, wob) {
    for (const s of SEGS) {
      const n = nodes[`${cid}_${s}`], na = a.nodes[s], nb = b.nodes[s];
      pTmp.fromArray(na.p); qTmp.fromArray(na.q);
      if (f > 0) { pTmp.lerp(vTmp.fromArray(nb.p), f); qTmp.slerp(qTmp2.fromArray(nb.q), f); }
      n.position.lerp(pTmp, k);
      const side = s.slice(-1);
      if (s.startsWith('Forearm') && a.scratch.includes(side)) {
        n.quaternion.copy(qTmp.multiply(qWob.setFromAxisAngle(X, wob * 0.13 * (side === 'L' ? -1 : 1))));
      } else n.quaternion.slerp(qTmp, k);
    }
  }

  // ---------- police chase ----------
  const LANE = 1.55, SEG_LEN = 24, N_SEG = 5;
  const THEMES = [
    { sky: 0x8fd3ff, hemi: 1.15, sun: 2.2 }, { sky: 0xffb37a, hemi: 0.95, sun: 1.8 },
    { sky: 0x27305e, hemi: 0.55, sun: 0.9 }, { sky: 0xb7e0c0, hemi: 1.1, sun: 2.0 },
  ];
  const run = { active: false, over: false, lane: 0, x: 0, y: 0, vy: 0, slideT: 0, speed: 9, dist: 0, stage: 1, phase: 0,
    copNear: 0, copZ: 8, copX: 0, next: 0, objs: [], coins: 0, scratches0: 0, stumble: 0, grounds: [] };
  const runWorld = new THREE.Group();
  runWorld.visible = false;
  scene.add(runWorld);
  const pools = {};
  const hemi = hemi2;

  function cloneOf(name) {
    const pool = pools[name] || (pools[name] = []);
    const o = pool.pop() || nodes[name].clone();
    o.visible = true; o.userData.tpl = name;
    return o;
  }
  function buildRunWorld() {
    for (let i = 0; i < N_SEG; i++) {
      const g = nodes.Run_Ground.clone();
      g.visible = true;
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const b = nodes[`Run_Building${(i * 2 + j + (side > 0 ? 1 : 0)) % 3}`].clone();
          b.visible = true; b.position.set(side * 8.2, 0, -8 + j * 8);
          g.add(b);
        }
        for (let j = 0; j < 2; j++) {
          const t = nodes.Run_Tree.clone();
          t.visible = true; t.position.set(side * 4.1, 0.1, -6 + j * 12 + side);
          t.scale.setScalar(0.8 + ((i + j) % 3) * 0.15);
          g.add(t);
        }
      }
      g.position.z = -i * SEG_LEN + SEG_LEN;
      runWorld.add(g); run.grounds.push(g);
    }
  }
  function clearObjs() {
    for (const o of run.objs) { runWorld.remove(o.node); pools[o.node.userData.tpl].push(o.node); }
    run.objs.length = 0;
  }
  function spawnRow(z) {
    const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5);
    const count = Math.random() < 0.35 + run.stage * 0.08 ? 2 : 1;
    let blocks = 0;
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      let type = r < 0.36 ? 'jump' : r < 0.66 ? 'slide' : 'block';
      if (type === 'block' && ++blocks > 2) type = 'jump';
      const tpl = type === 'jump' ? 'Obs_Barrier' : type === 'slide' ? 'Obs_Bar' : `Obs_Car${Math.random() < 0.5 ? 0 : 1}`;
      const node = cloneOf(tpl);
      node.position.set(lanes[i] * LANE, 0, z); node.rotation.set(0, 0, 0);
      runWorld.add(node);
      run.objs.push({ node, type, z, hit: false });
    }
    if (Math.random() < 0.7) {                                // a line of coins in a free lane
      const lx = lanes[2] * LANE;
      for (let j = 0; j < 4; j++) {
        const node = cloneOf('Run_Coin');
        node.position.set(lx, 0.9, z - 2 - j * 1.6);
        runWorld.add(node);
        run.objs.push({ node, type: 'coin', z: node.position.z, hit: false });
      }
    }
  }
  function applyTheme() {
    const th = THEMES[(run.stage - 1) % THEMES.length];
    scene.background.setHex(th.sky); scene.fog = new THREE.Fog(th.sky, 30, 85);
    hemi.intensity = th.hemi; sun.intensity = th.sun;
  }
  function showRunInfo() {
    $('runInfo').textContent = `🚓 שלב ${run.stage} · ${Math.floor(run.dist)} מ׳${run.copNear > 0 ? ' · השוטר קרוב!' : ''}`;
  }
  function startRun() {
    if (!ready) return;
    closeShop();
    if (sneak.active) stopSneak(); if (fight.active) stopFight(); if (shared.active) stopTogether(); if (life.active) stopLife();
    Object.assign(run, { active: true, over: false, lane: 0, x: 0, y: 0, vy: 0, slideT: 0, speed: 9, dist: 0, stage: 1,
      phase: 0, copNear: 0, copZ: 8, copX: 0, next: -30, coins: 0, scratches0: state.score, stumble: 0 });
    clearObjs();
    for (let z = -30; z > -80; z -= 14) spawnRow(z);
    run.next = 14;
    runWorld.visible = true; nodes.cop_Root.visible = true;
    $('runOver').hidden = true; $('shopBtn').hidden = true; $('runInfo').hidden = false;
    for (const el of mount.querySelectorAll('.clicker')) el.hidden = true;
    $('modeBtn').textContent = '🛋️ לסלון';
    const h = $('hint'); h.hidden = false;
    h.textContent = matchMedia('(pointer: coarse)').matches
      ? 'החליקו לצדדים, למעלה לקפיצה, למטה לגלישה · הקשה = גירבוץ'
      : 'חצים: לזוז, לקפוץ, לגלוש · רווח = גירבוץ';
    later(() => { if (run.active) h.hidden = true; }, 5000);
    camera.fov = camera.aspect > 1 ? 52 : 72; camera.updateProjectionMatrix();
    $('speed').classList.add('on');
    applyTheme(); applyEquip(true); showRunInfo();
    talk('משטרת הגירבוצים! תברח!', 2200);
    tones([880, 660, 880, 660], 'square', 0.16);
  }
  function stopRun() {
    run.active = false; run.over = false;
    clearObjs();
    runWorld.visible = false; nodes.cop_Root.visible = false;
    $('runOver').hidden = true; $('shopBtn').hidden = false; $('runInfo').hidden = true; $('hint').hidden = true;
    for (const el of mount.querySelectorAll('.clicker')) el.hidden = false;
    $('modeBtn').textContent = '🚓 בריחה';
    scene.background.setHex(0x1b1410); scene.fog = null; hemi.intensity = 1.1; sun.intensity = 2.2;
    $('speed').classList.remove('on');
    camera.fov = 40; camera.updateProjectionMatrix();
    applyEquip(true);
  }
  function runMove(d) { if (!run.over) run.lane = Math.max(-1, Math.min(1, run.lane + d)); }
  function runJump() { if (!run.over && run.y === 0) { run.vy = 7.2; run.slideT = 0; tones([520, 700], 'sine', 0.06); } }
  function runSlide() { if (!run.over) { run.slideT = 0.75; if (run.y > 0) run.vy = -9; } }
  function runHit() {
    shake(0.45); flashHurt();
    tones([200, 120], 'sawtooth', 0.1);
    if (navigator.vibrate) navigator.vibrate(60);
    if (run.copNear > 0) {
      run.over = true;
      const got = state.score - run.scratches0;
      $('runStats').textContent = `ברחת ${Math.floor(run.dist)} מטר עד שלב ${run.stage}, גירבצת ${got} פעמים תוך כדי ריצה ואספת ${run.coins} מטבעות בדרך.`;
      later(() => { if (run.over) $('runOver').hidden = false; }, 900);
      talk('תפסתי אותך, מגרבץ!', 2500);
    } else { run.copNear = 7; run.stumble = 0.5; talk('עצור! אסור לגרבץ ברחוב!', 2000); }
    showRunInfo();
  }
  function updateRun(dt, t, wob) {
    const root = nodes[`${char}_Root`], cop = nodes.cop_Root;
    if (!run.over) {
      run.stumble = Math.max(0, run.stumble - dt);
      const v = run.speed * (run.stumble > 0 ? 0.55 : 1);
      run.dist += v * dt; run.phase += v * dt * 0.75;
      const stage = 1 + Math.floor(run.dist / 250);
      if (stage !== run.stage) {
        run.stage = stage; applyTheme();
        state.coins += 50; run.coins += 50; save(); updateHud();
        const bn = $('banner'); bn.textContent = `שלב ${stage}! +50 🪙`;
        bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
        tones([523, 659, 784, 1046]);
      }
      run.speed = Math.min(20, 9 + (run.stage - 1) * 1.6);
      if (Math.floor(run.dist) % 5 === 0) showRunInfo();
      // physics
      run.x += (run.lane * LANE - run.x) * Math.min(1, dt * 12);
      if (run.y > 0 || run.vy > 0) { run.vy -= 19 * dt; run.y = Math.max(0, run.y + run.vy * dt); if (run.y === 0) run.vy = 0; }
      run.slideT = Math.max(0, run.slideT - dt);
      if (run.copNear > 0) { run.copNear -= dt; if (run.copNear <= 0) showRunInfo(); }
      // world scroll
      for (const g of run.grounds) { g.position.z += v * dt; if (g.position.z > SEG_LEN * 1.5) g.position.z -= SEG_LEN * N_SEG; }
      run.next -= v * dt;
      if (run.next <= 0) { spawnRow(-80); run.next = Math.max(9, 15 - run.stage); }
      for (let i = run.objs.length - 1; i >= 0; i--) {
        const o = run.objs[i];
        o.z += v * dt; o.node.position.z = o.z;
        if (o.type === 'coin') o.node.rotation.y = t * 4;
        if (!o.hit && Math.abs(o.z) < (o.type === 'block' ? 1.5 : 0.55) && Math.abs(o.node.position.x - run.x) < 0.8) {
          if (o.type === 'coin') {
            if (run.y < 1.3) { o.hit = true; o.node.visible = false; state.coins += 5; run.coins += 5; pop($('coins')); updateHud(); tones([1200], 'sine'); }
          } else if ((o.type === 'jump' && run.y < 0.5) || (o.type === 'slide' && run.slideT <= 0) || o.type === 'block') {
            o.hit = true; runHit();
          }
        }
        if (o.z > 10) { runWorld.remove(o.node); pools[o.node.userData.tpl].push(o.node); run.objs.splice(i, 1); }
      }
    }
    // player
    root.position.set(run.x, run.y, 0);
    root.rotation.set(0, Math.PI, (run.lane * LANE - run.x) * 0.12);
    const k = 1 - Math.exp(-dt * 18), kf = (run.phase % 1 + 1) % 1 * 8, i = Math.floor(kf);
    if (run.over) setPose(char, poses.slide, poses.slide, 0, k, 0);
    else if (run.slideT > 0 && run.y === 0) setPose(char, poses.slide, poses.slide, 0, k, wob);
    else if (run.y > 0.05) setPose(char, poses.jump, poses.jump, 0, k, wob);
    else setPose(char, poses[`run${i}`], poses[`run${(i + 1) % 8}`], kf - i, k, wob);
    // the cop: out of sight behind the camera until you stumble
    const wantZ = run.over ? 0.9 : run.copNear > 0 ? 2.4 : 8.5;
    run.copZ += (wantZ - run.copZ) * Math.min(1, dt * 3);
    run.copX += (run.x - run.copX) * Math.min(1, dt * 5);
    cop.position.set(run.copX, 0, run.copZ); cop.rotation.set(0, Math.PI, 0);
    const ck = ((run.phase + 0.3) % 1) * 8, ci = Math.floor(ck);
    if (run.over) setPose('cop', poses.crun0, poses.crun0, 0, k, 0);
    else setPose('cop', poses[`crun${ci}`], poses[`crun${(ci + 1) % 8}`], ck - ci, k, 0);
    // camera behind the runner
    const wide = camera.aspect > 1;
    camera.position.set(run.x * 0.75, wide ? 3.3 : 4.2, wide ? 6.2 : 7.2);
    camera.lookAt(run.x * 0.75, 1.1, -5);
  }
  listen($('modeBtn'), 'click', () => (run.active ? stopRun() : startRun()));
  listen($('runAgain'), 'click', startRun);
  listen($('runHome'), 'click', stopRun);
  window.game = { state, equip, scratch, applyEquip, updateHud, openShop, closeShop, run, startRun, stopRun, runMove, runJump, runSlide, CATALOG };   // handy for testing


  // ---------- sneak mode: scratch only when nobody is looking ----------
  const SNEAK_ROOMS = [
    { id: 'living', node: 'Room', npc: ['kid', 'woman', 'man'], line: 'בסלון… מתי כולם יסתכלו הצידה?' },
    { id: 'super', node: 'SneakRoom_super', npc: ['cashier', 'woman', 'man', 'kid'], line: 'בסופר צריך לגרבץ בשקט!' },
    { id: 'hospital', node: 'SneakRoom_hospital', npc: ['nurse', 'man', 'woman'], line: 'שקט, בית חולים!' },
    { id: 'court', node: 'SneakRoom_court', npc: ['ref', 'kid', 'man', 'woman'], line: 'באמצע משחק כדורסל?!' },
  ];
  const NPC_SLOTS = [[-2.6, 0, -0.4], [2.6, 0, -0.4], [-3.4, 0, -1.9], [3.4, 0, -1.9], [0, 0, -2.7], [-1.5, 0, -3.3], [1.5, 0, -3.3]];
  const sneak = { active: false, over: false, stage: 1, room: 0, phase: 'safe', timer: 0, prog: 0, coins: 0, cleared: 0, npcs: [] };
  const sneakWorld = new THREE.Group();
  scene.add(sneakWorld);
  let sneakRoomNode = null;

  function showSneakRoom() {
    for (const r of SNEAK_ROOMS) if (nodes[r.node]) nodes[r.node].visible = false;
    nodes.Room.visible = false; nodes.Classroom.visible = false;
    const r = SNEAK_ROOMS[sneak.room % SNEAK_ROOMS.length];
    sneakRoomNode = nodes[r.node]; sneakRoomNode.visible = true;
  }
  function spawnNPCs() {
    for (const o of sneak.npcs) sneakWorld.remove(o.node);
    sneak.npcs.length = 0;
    const r = SNEAK_ROOMS[sneak.room % SNEAK_ROOMS.length];
    const count = Math.min(NPC_SLOTS.length, 2 + sneak.stage);
    for (let i = 0; i < count; i++) {
      const type = r.npc[i % r.npc.length];
      const node = nodes[`NPC_${type}_Root`].clone();
      node.visible = true;
      node.position.fromArray(NPC_SLOTS[i]);
      node.rotation.y = Math.PI;                 // back turned (safe)
      sneakWorld.add(node);
      sneak.npcs.push({ node, yaw: Math.PI });
    }
  }
  function sneakDur() {
    return { safe: Math.max(1.1, 3.0 - sneak.stage * 0.22), warn: Math.max(0.35, 0.75 - sneak.stage * 0.03), watch: 1.0 + Math.min(1.3, sneak.stage * 0.12) };
  }
  function setWatch() {
    const w = $('watch');
    if (sneak.phase === 'safe') { w.textContent = '😌 גרבץ עכשיו!'; w.className = 'safe'; }
    else if (sneak.phase === 'warn') { w.textContent = '👀 נזהרים…'; w.className = 'warn'; }
    else { w.textContent = '🛑 אל תזוז!'; w.className = 'danger'; }
  }
  function sneakInfo() { $('sneakInfo').textContent = `🥷 חדר ${sneak.stage} · ${SNEAK_ROOMS[sneak.room % SNEAK_ROOMS.length].id === 'living' ? 'סלון' : SNEAK_ROOMS[sneak.room % SNEAK_ROOMS.length].id === 'super' ? 'סופר' : SNEAK_ROOMS[sneak.room % SNEAK_ROOMS.length].id === 'hospital' ? 'בית חולים' : 'מגרש'}`; }

  function startSneak() {
    if (!ready) return;
    closeShop(); if (run.active) stopRun(); if (shared.active) stopTogether(); if (life.active) stopLife();
    Object.assign(sneak, { active: true, over: false, stage: 1, room: 0, phase: 'safe', timer: sneakDur().safe, prog: 0, coins: 0, cleared: 0 });
    sneakWorld.visible = true;
    showSneakRoom(); spawnNPCs(); applyEquip(true);
    $('sneakOver').hidden = true; $('shopBtn').hidden = true; $('modeBtn').hidden = true;
    $('sneakInfo').hidden = false; $('watch').hidden = false;
    for (const el of mount.querySelectorAll('.clicker')) el.hidden = true;
    $('sneakBtn').textContent = '🛋️ לסלון';
    const h = $('hint'); h.hidden = false;
    h.textContent = 'גרבץ רק כשכתוב "גרבץ עכשיו" · כשמסתכלים — עצור!';
    later(() => { if (sneak.active) h.hidden = true; }, 5000);
    setWatch(); sneakInfo();
    talk(SNEAK_ROOMS[0].line, 2400);
  }
  function stopSneak() {
    sneak.active = false; sneak.over = false;
    for (const o of sneak.npcs) sneakWorld.remove(o.node);
    sneak.npcs.length = 0; sneakWorld.visible = false;
    if (sneakRoomNode) sneakRoomNode.visible = false;
    $('sneakOver').hidden = true; $('shopBtn').hidden = false; $('modeBtn').hidden = false;
    $('sneakInfo').hidden = true; $('watch').hidden = true; $('hint').hidden = true;
    for (const el of mount.querySelectorAll('.clicker')) el.hidden = false;
    $('sneakBtn').textContent = '😳 בסתר';
    applyEquip(true);
  }
  function sneakClear() {
    sneak.cleared++; sneak.stage++; sneak.room++;
    state.coins += 150; sneak.coins += 150;
    state.stats.sneakBest = Math.max(state.stats.sneakBest || 0, sneak.cleared);
    const bn = $('banner'); bn.textContent = `חדר נוקה! +150 🪙`;
    bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
    tones([523, 659, 784, 1046]); burst(); flyCoins(4); talk('יש! עוד חדר', 1800);
    sneak.prog = 0; sneak.phase = 'safe'; sneak.timer = sneakDur().safe;
    showSneakRoom(); spawnNPCs(); setWatch(); sneakInfo(); save(); updateHud();
  }
  function sneakCaught() {
    sneak.over = true;
    shake(0.35); flashHurt();
    tones([200, 150, 110], 'sawtooth', 0.12); if (navigator.vibrate) navigator.vibrate(80);
    talk('תפסתי אותך מגרבץ!', 2600);
    $('watch').textContent = '🚨 נתפסת!'; $('watch').className = 'danger';
    $('sneakStats').textContent = `ניקית ${sneak.cleared} חדרים והגעת לחדר ${sneak.stage}, ואספת ${sneak.coins} מטבעות — עד שתפסו אותך מגרבץ.`;
    later(() => { if (sneak.over) $('sneakOver').hidden = false; }, 900);
    commentate('caught');
  }
  function sneakScratch(x, y) {
    if (sneak.over) return;
    if (sneak.phase === 'watch') { sneakCaught(); return; }
    state.score++; state.stats.scratch++; state.coins += 2; sneak.coins += 2;
    sneak.prog += 100 / 24;
    scratchT = 0.32; lastScratch = performance.now();
    pop($('score')); pop($('coins'));
    floatText((x ?? innerWidth / 2) + (Math.random() - 0.5) * 40, y ?? innerHeight * 0.6, '+1');
    scratchSound(0.35);
    spawnSparks(5);
    if (Math.random() < 0.25) groan();
    if (navigator.vibrate) navigator.vibrate(8);
    if (sneak.prog >= 100) sneakClear();
    save(); updateHud();
  }
  function updateSneak(dt, t) {
    if (!sneak.over) {
      sneak.timer -= dt;
      if (sneak.timer <= 0) {
        const d = sneakDur();
        sneak.phase = sneak.phase === 'safe' ? 'warn' : sneak.phase === 'warn' ? 'watch' : 'safe';
        sneak.timer = d[sneak.phase];
        setWatch();
      }
    }
    const target = (sneak.phase === 'safe' && !sneak.over) ? Math.PI : 0;   // face player while warning/watching
    for (const o of sneak.npcs) {
      o.yaw += (target - o.yaw) * Math.min(1, dt * 7);
      o.node.rotation.y = o.yaw;
    }
    $('sneakInfo').textContent = `🥷 חדר ${sneak.stage} · ${Math.floor(sneak.prog)}%`;
  }
  listen($('sneakBtn'), 'click', () => (sneak.active ? stopSneak() : startSneak()));
  listen($('sneakAgain'), 'click', startSneak);
  listen($('sneakHome'), 'click', stopSneak);
  Object.assign(window.game, { sneak, startSneak, stopSneak });


  // ---------- fight mode: brawl against waves of arsim ----------
  const FIGHT_ROOMS = [
    { id: 'home', node: 'Room', label: 'הבית', sky: 0x1b1410, line: 'מי מחפש מכות?' },
    { id: 'beach', node: 'FightRoom_beach', label: 'חוף הים', sky: 0x7ec8ff, line: 'בחוף אף אחד לא מגרבץ עליי!' },
    { id: 'water', node: 'FightRoom_water', label: 'פארק המים', sky: 0x6ad0ff, line: 'גם בפארק מים — מכות!' },
  ];
  const ARS = ['ars1', 'ars2', 'ars3'];
  const TAUNTS = ['מה אתה מסתכל?!', "בוא'נה אחי", 'אתה מחפש?', 'חחח חלאש', 'יאללה ביי', 'אל תזוז'];
  const fight = { active: false, over: false, wave: 1, hp: 5, maxHp: 5, kos: 0, coins: 0, room: 0, enemies: [], punchT: 0, punchLeft: false, hurtT: 0, shake: 0, faceYaw: 0, flashT: 0 };
  const fightWorld = new THREE.Group();
  scene.add(fightWorld);
  let fightRoomNode = null;
  const fv = new THREE.Vector3();
  const fkeys = new Set();
  const fplayer = new THREE.Vector3();
  const dvec = new THREE.Vector3();

  function showFightRoom() {
    for (const r of FIGHT_ROOMS) if (nodes[r.node]) nodes[r.node].visible = false;
    nodes.Room.visible = false; nodes.Classroom.visible = false;
    const r = FIGHT_ROOMS[fight.room % FIGHT_ROOMS.length];
    fightRoomNode = nodes[r.node]; fightRoomNode.visible = true;
    scene.background.setHex(r.sky);
    scene.fog = r.id === 'home' ? null : new THREE.Fog(r.sky, 22, 60);
  }
  function fightInfo() {
    const r = FIGHT_ROOMS[fight.room % FIGHT_ROOMS.length];
    $('fightInfo').textContent = `🥊 גל ${fight.wave} · ${r.label} · ${'❤️'.repeat(fight.hp)}${'🖤'.repeat(Math.max(0, fight.maxHp - fight.hp))}`;
  }
  function spawnWave() {
    const count = Math.min(9, 2 + fight.wave);
    const ultras = Math.min(3, 1 + Math.floor(fight.wave / 3));
    const um = findItem('undies', state.equip.undies);
    const scarfMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(um.main), roughness: 0.85, metalness: um.metal || 0 });
    for (let i = 0; i < count; i++) {
      const isU = i < ultras;
      const type = isU ? 'ultra' : ARS[i % ARS.length];
      const node = nodes[`NPC_${type}_Root`].clone(true);
      node.visible = true;
      if (isU) node.traverse((o) => { if (o.isMesh && o.material && /_Scarf$/.test(o.material.name)) o.material = scarfMat; });
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const rad = 3.2 + Math.random() * 1.6;
      const pos = new THREE.Vector3(fight.px + Math.sin(ang) * rad, 0, fight.pz + Math.cos(ang) * rad);
      node.position.copy(pos);
      fightWorld.add(node);
      fight.enemies.push({ node, pos, state: 'walk', t: 0, hitCd: 0.5 + Math.random(), ultra: isU, hp: isU ? 2 : 1 });
    }
    fightInfo();
  }
  function startFight() {
    if (!ready) return;
    closeShop(); if (run.active) stopRun(); if (sneak.active) stopSneak(); if (shared.active) stopTogether(); if (life.active) stopLife();
    Object.assign(fight, { active: true, over: false, wave: 1, hp: 5, kos: 0, coins: 0, room: 0, punchT: 0, hurtT: 0, shake: 0, faceYaw: 0, flashT: 0, px: 0, pz: 0, moving: 0, moveYaw: 0 });
    fkeys.clear();
    fight.enemies.length = 0;
    fightWorld.visible = true;
    showFightRoom(); applyEquip(true); spawnWave();
    camera.fov = camera.aspect > 1 ? 52 : 66; camera.updateProjectionMatrix();
    $('fightOver').hidden = true; $('shopBtn').hidden = true; $('modeBtn').hidden = true; $('sneakBtn').hidden = true;
    $('fightInfo').hidden = false;
    for (const el of mount.querySelectorAll('.clicker')) el.hidden = true;
    $('fightBtn').textContent = '🛋️ לסלון';
    const h = $('hint'); h.hidden = false;
    h.textContent = matchMedia('(pointer: coarse)').matches ? 'גרור כדי לזוז · הקש כדי להרביץ' : 'חצים / WASD כדי לזוז · רווח / הקשה להרביץ';
    later(() => { if (fight.active) h.hidden = true; }, 5000);
    fightInfo(); talk('זהירות — האולטראס באים עם צעיפים שלך וצועקים חזק!', 2600);
  }
  function stopFight() {
    fight.active = false; fight.over = false; fkeys.clear();
    for (const e of fight.enemies) fightWorld.remove(e.node);
    fight.enemies.length = 0; fightWorld.visible = false;
    if (fightRoomNode) fightRoomNode.visible = false;
    scene.background.setHex(0x1b1410); scene.fog = null;
    camera.fov = 40; camera.updateProjectionMatrix();
    $('fightOver').hidden = true; $('shopBtn').hidden = false; $('modeBtn').hidden = false; $('sneakBtn').hidden = false;
    $('fightInfo').hidden = true; $('hint').hidden = true;
    for (const el of mount.querySelectorAll('.clicker')) el.hidden = false;
    $('fightBtn').textContent = '🥊 מכות';
    applyEquip(true);
  }
  function fightOver() {
    fight.over = true;
    tones([220, 160, 110, 80], 'sawtooth', 0.14); if (navigator.vibrate) navigator.vibrate([60, 40, 90]);
    talk('אוף… קיבלתי מכות', 2600);
    $('fightStats').textContent = `שרדת ${fight.wave} גלים והפלת ${fight.kos} ערסים, ואספת ${fight.coins} מטבעות — עד שהם גברו עליך.`;
    later(() => { if (fight.over) $('fightOver').hidden = false; }, 900);
    commentate('fightlose');
  }
  function enemyScreenPos(node) {
    node.getWorldPosition(fv); fv.y += 1.9; fv.project(camera);
    return [(fv.x * 0.5 + 0.5) * innerWidth, (-fv.y * 0.5 + 0.5) * innerHeight];
  }
  function fightPunch(x, y) {
    if (fight.over) return;
    // the nearest still-advancing ars within reach gets knocked down
    fplayer.set(fight.px, 0, fight.pz);
    let best = null, bd = 2.3;
    for (const e of fight.enemies) { if (e.state !== 'walk') continue; const d = e.pos.distanceTo(fplayer); if (d < bd) { bd = d; best = e; } }
    fight.punchT = 0.18; fight.punchLeft = !fight.punchLeft;
    scratchSound(0.3); pop($('score'));
    if (best) {
      fight.faceYaw = Math.atan2(best.pos.x - fight.px, best.pos.z - fight.pz);
      const [sx, sy] = enemyScreenPos(best.node);
      best.hp = (best.hp || 1) - 1;
      if (best.hp > 0) {                                   // ultra shrugs off the first hit
        best.pos.x += (best.pos.x - fight.px) * 0.35; best.pos.z += (best.pos.z - fight.pz) * 0.35;
        fight.shake = 0.25; tones([260, 160], 'square', 0.05); floatText(sx, sy, '😤');
        shoutTaunt(sx, sy, true); if (navigator.vibrate) navigator.vibrate(12);
        return;
      }
      best.state = 'ko'; best.t = 0;
      fight.kos++; state.stats.fightKos = (state.stats.fightKos || 0) + 1;
      const pay = best.ultra ? 25 : 10;
      fight.coins += pay; state.coins += pay; state.score++; state.stats.scratch++;
      fight.shake = best.ultra ? 0.5 : 0.3;
      bloomKick = Math.max(bloomKick, best.ultra ? 0.6 : 0.25);
      tones(best.ultra ? [360, 220, 140] : [320, 180], 'square', 0.05);
      pop($('coins'));
      floatText(sx, sy, best.ultra ? '💥🔥' : '💥');
      shoutTaunt(sx, sy, best.ultra);
      if (navigator.vibrate) navigator.vibrate(best.ultra ? 30 : 15);
      if (!fight.enemies.some((e) => e.state === 'walk')) nextWave();
      save(); updateHud();
    }
  }
  function nextWave() {
    fight.wave++;
    state.coins += 30; fight.coins += 30;
    if (fight.wave % 3 === 1) { fight.room++; showFightRoom(); talk(FIGHT_ROOMS[fight.room % FIGHT_ROOMS.length].line, 2200); }
    const bn = $('banner'); bn.textContent = `גל ${fight.wave}! +30 🪙`;
    bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
    tones([523, 659, 784]);
    later(() => { if (fight.active && !fight.over) spawnWave(); }, 700);
    if (fight.wave % 3 === 0) commentate('wave');
    save(); updateHud();
  }
  function updateFight(dt, t) {
    const root = nodes[`${char}_Root`];
    fight.punchT = Math.max(0, fight.punchT - dt);
    fight.hurtT = Math.max(0, fight.hurtT - dt);
    fight.shake = Math.max(0, fight.shake - dt * 1.5);
    // move the player around the arena
    let mx = 0, mz = 0;
    if (fkeys.has('l')) mx -= 1; if (fkeys.has('r')) mx += 1;
    if (fkeys.has('u')) mz -= 1; if (fkeys.has('d')) mz += 1;
    if (!fight.over && (mx || mz)) {
      const L = Math.hypot(mx, mz) || 1, sp = 4.2 * dt;
      fight.px = Math.max(-3.4, Math.min(3.4, fight.px + mx / L * sp));
      fight.pz = Math.max(-3.0, Math.min(3.2, fight.pz + mz / L * sp));
      fight.moveYaw = Math.atan2(mx, mz); fight.moving = 0.2;
    }
    fight.moving = Math.max(0, fight.moving - dt);
    fplayer.set(fight.px, 0, fight.pz);
    if (!fight.over) {
      const speed = 0.9 + fight.wave * 0.07;
      for (const e of fight.enemies) {
        if (e.state === 'walk') {
          e.hitCd = Math.max(0, e.hitCd - dt);
          dvec.subVectors(fplayer, e.pos); const dist = dvec.length();
          const dx = dist > 0 ? dvec.x / dist : 0, dz = dist > 0 ? dvec.z / dist : 0;
          e.pos.x += dx * speed * dt; e.pos.z += dz * speed * dt;
          e.node.position.set(e.pos.x, Math.abs(Math.sin(t * 8 + e.pos.x)) * 0.05, e.pos.z);
          e.node.rotation.y = Math.atan2(fight.px - e.pos.x, fight.pz - e.pos.z);
          if (dist <= 1.1 && e.hitCd <= 0) {
            e.hitCd = 10; e.pos.x -= dx * 1.6; e.pos.z -= dz * 1.6;
            fight.hp--; flashHurt(); fight.hurtT = 0.35; fight.shake = e.ultra ? 0.55 : 0.35; fight.faceYaw = Math.atan2(e.pos.x - fight.px, e.pos.z - fight.pz);
            tones([140, 90], 'sawtooth', 0.08); if (navigator.vibrate) navigator.vibrate(e.ultra ? 70 : 40);
            e.node.getWorldPosition(fv); fv.y += 2; fv.project(camera);
            if (fv.z < 1) shoutTaunt((fv.x * 0.5 + 0.5) * innerWidth, (-fv.y * 0.5 + 0.5) * innerHeight, e.ultra);
            fightInfo(); if (fight.hp <= 0) fightOver();
          }
        } else {
          e.t += dt;
          e.node.rotation.x = THREE.MathUtils.lerp(e.node.rotation.x, -1.35, 1 - Math.exp(-dt * 10));
          e.node.position.y = -Math.min(0.5, e.t * 0.6);
          if (e.t > 0.9) fightWorld.remove(e.node);
        }
      }
      fight.enemies = fight.enemies.filter((e) => !(e.state === 'ko' && e.t > 0.9));
    }
    const pz = fight.hurtT > 0 ? poses.hurt : fight.punchT > 0 ? (fight.punchLeft ? poses.punchL : poses.punchR) : poses.fstance;
    setPose(char, pz, pz, 0, 1 - Math.exp(-dt * 16), 0);
    const targetYaw = (fight.punchT > 0 || fight.hurtT > 0) ? fight.faceYaw : (fight.moving > 0 ? fight.moveYaw : 0);
    root.position.set(fight.px, 0, fight.pz);
    root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, targetYaw, 1 - Math.exp(-dt * 10));
  }
  listen($('fightBtn'), 'click', () => (fight.active ? stopFight() : startFight()));
  listen($('fightAgain'), 'click', startFight);
  listen($('fightHome'), 'click', stopFight);
  Object.assign(window.game, { fight, startFight, stopFight, fightPunch });


  // ---------- online: username, world leaderboard, friends, shared room ----------
  let myId = '', myName = '', online = false;
  let lastComment = 0, commentTimer = 0;
  let scoresSnap = [], lastSubmitted = -1, submitTimer = 0, socTab = 'world';
  const shared = { active: false, peers: new Map(), myPulse: 0, presT: 0, lastSent: 0 };
  const sharedWorld = new THREE.Group();
  scene.add(sharedWorld);
  const peerLabels = $('peerLabels');

  try { myName = localStorage.getItem('girbutzName') || ''; } catch {}
  function setNameChip() {
    const c = $('nameChip');
    if (myName) { c.textContent = '👤 ' + myName; c.hidden = false; } else c.hidden = true;
  }
  setNameChip();

  // A random id kept in this browser is the player's key on the server (score row,
  // saved progress and presence). There are no accounts and no passwords.
  function initIdentity() {
    try { myId = localStorage.getItem('girbutzId') || ''; } catch {}
    if (!myId) {
      const raw = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
      myId = raw.replace(/[^A-Za-z0-9_-]/g, '');
      try { localStorage.setItem('girbutzId', myId); } catch {}
    }
  }
  // JSON request to the game API. Resolves to the parsed body, or null when the
  // server cannot be reached, so the game keeps working offline.
  async function api(method, path, body) {
    try {
      const res = await fetch(path, {
        method,
        headers: body ? { 'content-type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        keepalive: method !== 'GET',
      });
      return res.ok ? await res.json() : null;
    } catch { return null; }
  }
  async function initOnline() {
    initIdentity();
    await refreshScores();
    await loadAccount();
    if (!myName) needName();
    heartbeat(true);
  }
  async function refreshScores() {
    const d = await api('GET', '/api/girbutz/scores');
    online = !!d && Array.isArray(d.scores);
    if (!online) return false;
    scoresSnap = d.scores;
    if (!$('social').hidden) renderSocial();
    return true;
  }
  function pushScore() {
    if (!myId || !myName) return;
    lastSubmitted = state.best;
    api('PUT', '/api/girbutz/scores', { id: myId, name: myName, best: state.best, lastSeen: Date.now() });
  }
  function submitScore() { if (myId && myName && state.best > lastSubmitted) pushScore(); }
  function submitScoreSoon() { if (!myId || !myName) return; clearTimeout(submitTimer); submitTimer = later(submitScore, 2500); }

  // ---- login ----
  let afterLogin = null;
  function needName(then) {
    if (myName) { then && then(); return; }
    afterLogin = then || null;
    $('login').hidden = false;
    later(() => $('loginName').focus(), 50);
  }
  async function doLogin() {
    const v = $('loginName').value.trim().slice(0, 16);
    if (!v) return;
    myName = v; try { localStorage.setItem('girbutzName', myName); } catch {}
    setNameChip();
    $('login').hidden = true;
    lastSubmitted = -1; pushScore();
    await loadAccount();
    lastSeenAt = 0; heartbeat();
    saveAccountNow();
    const f = afterLogin; afterLogin = null; if (f) f();
  }
  listen($('loginGo'), 'click', doLogin);
  listen($('loginName'), 'keydown', (e) => { if (e.key === 'Enter') doLogin(); });

  // ---- social overlay (leaderboard + friends) ----
  function friendsList() { try { return JSON.parse(localStorage.getItem('girbutzFriends') || '[]'); } catch { return []; } }
  function saveFriends(a) { try { localStorage.setItem('girbutzFriends', JSON.stringify(a)); } catch {} saveAccountSoon(); }
  function relTime(ts) {
    if (!ts) return '';
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return 'עכשיו'; if (m < 60) return `לפני ${m} ד׳`;
    const h = Math.floor(m / 60); if (h < 24) return `לפני ${h} ש׳`;
    return `לפני ${Math.floor(h / 24)} י׳`;
  }
  function row(rank, name, best, me, onRemove, lastSeen) {
    const el = document.createElement('div'); el.className = 'lbRow' + (me ? ' me' : '');
    el.innerHTML = `<div class="rk"></div><div class="nm"></div><div class="sc"></div>`;
    el.children[0].textContent = rank ? '#' + rank : '';
    el.children[1].textContent = name; el.children[2].textContent = (best ?? 0).toLocaleString('en-US');
    if (lastSeen) { const sp = document.createElement('span'); sp.className = 'seen'; sp.textContent = relTime(lastSeen); el.children[1].appendChild(sp); }
    if (onRemove) { const b = document.createElement('button'); b.className = 'rm'; b.textContent = '✕'; b.onclick = onRemove; el.appendChild(b); }
    return el;
  }
  function renderSocial() {
    $('socTitle').textContent = socTab === 'world' ? '🏆 שיא עולם' : '👥 חברים';
    for (const b of $('socTabs').children) b.className = b.dataset.t === socTab ? 'on' : '';
    $('socAdd').hidden = socTab !== 'friends';
    const list = $('socList'); list.replaceChildren();
    if (!online) { const m = document.createElement('div'); m.className = 'muted'; m.textContent = 'טבלת השיאים לא זמינה כרגע. נסו שוב מאוחר יותר.'; list.appendChild(m); return; }
    if (socTab === 'world') {
      if (!scoresSnap.length) { const m = document.createElement('div'); m.className = 'muted'; m.textContent = 'עדיין אין שיאים — תהיה הראשון!'; list.appendChild(m); return; }
      if (new Date().getHours() >= RAFFLE_HOUR && raffleWinner) {
        const rw = document.createElement('div'); rw.className = 'muted';
        rw.textContent = `💎 זוכה ההגרלה היום: ${raffleWinner.name || 'מישהו'}`;
        rw.style.color = '#9adcff'; rw.style.fontWeight = '800';
        list.appendChild(rw);
      }
      scoresSnap.forEach((r, i) => list.appendChild(row(i + 1, r.name || 'מישהו', r.best, r.id === myId, null, r.lastSeen)));
    } else {
      const fr = friendsList();
      if (!fr.length) { const m = document.createElement('div'); m.className = 'muted'; m.textContent = 'הוסיפו חברים לפי השם שלהם כדי לראות את השיאים שלהם.'; list.appendChild(m); }
      fr.forEach((fn) => {
        const hit = scoresSnap.find((r) => (r.name || '').toLowerCase() === fn.toLowerCase());
        list.appendChild(row(0, fn, hit ? hit.best : 0, false, () => { saveFriends(friendsList().filter((x) => x !== fn)); renderSocial(); }));
      });
    }
  }
  function openSocial() { needName(() => { $('social').hidden = false; socTab = 'world'; renderSocial(); refreshScores(); }); }
  listen($('socialBtn'), 'click', openSocial);
  listen($('socClose'), 'click', () => { $('social').hidden = true; });
  listen($('social'), 'pointerdown', (e) => { if (e.target === $('social')) $('social').hidden = true; });
  for (const b of $('socTabs').children) listen(b, 'click', () => { socTab = b.dataset.t; renderSocial(); });
  listen($('friendAdd'), 'click', () => {
    const v = $('friendName').value.trim().slice(0, 16); if (!v) return;
    const fr = friendsList(); if (!fr.some((x) => x.toLowerCase() === v.toLowerCase())) fr.push(v);
    saveFriends(fr); $('friendName').value = ''; renderSocial();
  });

  // ---- shared living room (room capability) ----
  const PEER_SLOTS = [[-2.0, 0, 0.6], [2.0, 0, 0.6], [-2.6, 0, -1.2], [2.6, 0, -1.2]];
  function refreshPeers(live) {
    const seen = new Set();
    live.slice(0, PEER_SLOTS.length).forEach((pe, i) => {
      seen.add(pe.peer);
      let o = shared.peers.get(pe.peer);
      const pc = (pe.presence.char && nodes[pe.presence.char + '_Root']) ? pe.presence.char : 'shmulik';
      if (!o || o.char !== pc) {
        if (o) { sharedWorld.remove(o.node); o.lab.remove(); }
        const node = nodes[pc + '_Root'].clone(true);
        node.visible = true;
        const lab = document.createElement('div'); lab.className = 'peerLabel'; peerLabels.appendChild(lab);
        o = { node, char: pc, lab, pulse: 0, lastS: -1, name: '', score: 0 };
        o.fore = node.getObjectByName(pc + '_ForearmR');
        if (o.fore) o.foreBase = o.fore.quaternion.clone();
        o.belly = node.getObjectByName(pc + '_Belly');
        sharedWorld.add(node);
        shared.peers.set(pe.peer, o);
      }
      const slot = PEER_SLOTS[i];
      o.node.position.set(slot[0], 0, slot[2]);
      o.node.rotation.y = Math.atan2(-slot[0], -slot[2]);   // face the centre (you)
      o.name = pe.presence.name || 'מישהו'; o.score = pe.presence.score || 0;
      if (typeof pe.presence.s === 'number' && pe.presence.s !== o.lastS) { o.lastS = pe.presence.s; o.pulse = 0.35; }
    });
    for (const [k, o] of shared.peers) if (!seen.has(k)) { sharedWorld.remove(o.node); o.lab.remove(); shared.peers.delete(k); }
    $('onlineChip').textContent = `👫 ${live.length + 1} מחוברים`;
  }
  function sharedPresence(leaving = false) {
    if (!myId) return;
    if (leaving) { api('POST', '/api/girbutz/presence', { id: myId, active: false }); return; }
    if (!shared.active) return;
    const now = performance.now();
    if (now - shared.lastSent < 900) return;          // about one update a second is plenty
    shared.lastSent = now;
    api('POST', '/api/girbutz/presence', { id: myId, active: true, name: myName || 'מישהו', char: state.equip.char, score: state.best, s: shared.myPulse });
  }
  async function pollPeers() {
    if (!shared.active || !myId) return;
    const d = await api('GET', `/api/girbutz/presence?me=${encodeURIComponent(myId)}`);
    if (d && shared.active) refreshPeers((d.peers || []).map((p) => ({ peer: p.id, presence: p })));
  }
  function startTogether() {
    needName(() => {
      if (run.active) stopRun(); if (sneak.active) stopSneak(); if (fight.active) stopFight(); if (life.active) stopLife();
      shared.active = true; sharedWorld.visible = true;
      $('togetherBtn').textContent = '🚪 יציאה'; $('onlineChip').hidden = false;
      applyEquip(true);
      if (!online) { $('onlineChip').textContent = '👫 אין חיבור לשרת כרגע'; talk('פה משחקים ביחד!', 2000); return; }
      sharedPresence(); pollPeers(); talk('בואו נגרבץ ביחד!', 2200);
    });
  }
  function stopTogether() {
    shared.active = false; sharedWorld.visible = false;
    for (const [, o] of shared.peers) { sharedWorld.remove(o.node); o.lab.remove(); }
    shared.peers.clear();
    $('togetherBtn').textContent = '👫 ביחד'; $('onlineChip').hidden = true;
    sharedPresence(true);
  }
  function updateTogether(dt, t) {
    shared.presT += dt;
    if (shared.presT > 0.2) { shared.presT = 0; sharedPresence(); }
    for (const [, o] of shared.peers) {
      o.pulse = Math.max(0, o.pulse - dt);
      if (o.fore && o.foreBase) {
        const w = o.pulse > 0 ? Math.sin(t * 42) * (o.pulse / 0.35) * 0.3 : 0;
        o.fore.quaternion.copy(o.foreBase).multiply(qWob.setFromAxisAngle(X, w));
      }
      if (o.belly) { const br = 1 + Math.sin(t * 1.6 + 1) * 0.02; o.belly.scale.set(br, br, 1 + (br - 1) * 2.5); }
      o.node.getWorldPosition(vTmp); vTmp.y += 2.0; vTmp.project(camera);
      if (vTmp.z < 1) {
        o.lab.style.left = `${(vTmp.x * 0.5 + 0.5) * innerWidth}px`;
        o.lab.style.top = `${(-vTmp.y * 0.5 + 0.5) * innerHeight}px`;
        o.lab.innerHTML = ''; const nb = document.createElement('div'); nb.textContent = o.name;
        const sb = document.createElement('b'); sb.textContent = '🪙 ' + (o.score || 0);
        o.lab.append(nb, sb); o.lab.style.display = 'block';
      } else o.lab.style.display = 'none';
    }
  }
  const COMMENT_CTX = {
    levelup: 'השחקן בדיוק עלה רמה בגירבוץ וקיבל מלא מטבעות.',
    caught: 'תפסו את השחקן מגרבץ כשאנשים הסתכלו עליו.',
    fightlose: 'השחקן הפסיד בקרב מכות מול חבורת ערסים.',
    wave: 'השחקן ניצח עוד גל של ערסים בקרב מכות.',
    stage: 'השחקן ברח עוד שלב ממשטרת הגירבוצים.',
    milestone: 'השחקן הגיע לשיא גירבוצים ענק.',
  };
  function showComment(line) {
    const el = $('commentary'); el.textContent = '🎙️ ' + line; el.classList.add('show');
    clearTimeout(commentTimer); commentTimer = later(() => el.classList.remove('show'), 5200);
  }
  async function commentate(kind) {
    if (performance.now() - lastComment < 12000) return;
    lastComment = performance.now();
    const d = await api('POST', '/api/girbutz/commentary', { kind });
    const line = String((d && d.text) || '').trim().split('\n')[0].slice(0, 90);
    if (line) { showComment(line); speak(line); }
  }
  Object.assign(window.game, { commentate });

  // ---------- per-account save + daily raffle (all inside the public scores list) ----------
  let accountLoaded = false, saveAcctTimer = 0, raffleGranted = false, raffleWinner = null, lastSeenAt = 0;
  const RAFFLE_HOUR = 14, RAFFLE_SKIN = 'diamond';
  function localDateKey() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hashStr(x) { let h = 2166136261; for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // Progress is stored under this player's id. The server keeps whatever the last
  // save sent, and loading only ever raises local values, so a second device never
  // wipes out a higher score.
  async function loadAccount() {
    if (!myId) return;
    const d = await api('GET', '/api/girbutz/save?id=' + encodeURIComponent(myId));
    if (!d) return;
    const s = d.save;
    if (s) {
      state.score = Math.max(state.score, +s.score || 0);
      state.coins = Math.max(state.coins, +s.coins || 0);
      state.best = Math.max(state.best, +s.best || 0);
      for (const cat in CATALOG) {
        for (const id of (s.owned && s.owned[cat]) || []) if (findItem(cat, id) && !state.owned[cat].includes(id)) state.owned[cat].push(id);
        if (s.equip && state.owned[cat].includes(s.equip[cat])) state.equip[cat] = s.equip[cat];
      }
      if (s.stats) for (const k in s.stats) state.stats[k] = Math.max(state.stats[k] || 0, +s.stats[k] || 0);
      if (s.claimed) state.claimed = Object.assign({}, s.claimed, state.claimed);
      if (Array.isArray(s.friends) && !friendsList().length) { try { localStorage.setItem('girbutzFriends', JSON.stringify(s.friends)); } catch {} }
      applyEquip(true); updateHud();
    }
    if (!myName && d.name) { myName = String(d.name).slice(0, 16); try { localStorage.setItem('girbutzName', myName); } catch {} setNameChip(); }
    accountLoaded = true;
    grantAll(); applyEquip(true); updateHud(); save(); saveAccountNow();
  }
  function saveAccountNow() {
    if (!accountLoaded || !myId || !myName) return;
    api('PUT', '/api/girbutz/save', {
      id: myId, name: myName,
      save: { score: state.score, coins: state.coins, best: state.best, owned: state.owned, equip: state.equip, stats: state.stats, claimed: state.claimed, friends: friendsList() },
    });
  }
  function saveAccountSoon() { if (!accountLoaded) return; clearTimeout(saveAcctTimer); saveAcctTimer = later(saveAccountNow, 2500); }
  // keeps this player's public row fresh (name, best, last seen), at most every 40s
  function heartbeat(force = false) {
    if (!myId || !myName || (!force && Date.now() - lastSeenAt < 40000)) return;
    lastSeenAt = Date.now();
    api('PUT', '/api/girbutz/scores', { id: myId, name: myName, best: state.best, lastSeen: Date.now() });
  }
  // daily raffle: deterministic pick from the public leaderboard + date, so every
  // client agrees on the winner with no extra shared data; only the winner unlocks.
  function computeWinner() {
    const pool = scoresSnap.filter((r) => r.id).sort((a, b) => (a.id < b.id ? -1 : 1));
    return pool.length ? pool[hashStr('raffle-' + localDateKey()) % pool.length] : null;
  }
  function checkRaffle() {
    if (new Date().getHours() < RAFFLE_HOUR) return;
    const w = computeWinner(); raffleWinner = w;
    if (w && w.id === myId && !raffleGranted && !state.owned.undies.includes(RAFFLE_SKIN)) {
      raffleGranted = true;
      state.owned.undies.push(RAFFLE_SKIN); state.equip.undies = RAFFLE_SKIN;
      applyEquip(true); save(); saveAccountNow(); updateHud(); if (!$('shop').hidden) renderShop();
      const bn = $('banner'); bn.textContent = '💎 זכית בהגרלה היומית! סקין יהלום!';
      bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
      tones([659, 880, 1046, 1319]); burst(); talk('זכית בהגרלה! קיבלת את סקין היהלום הבלעדי!', 3200);
    }
  }
  function leaveSave() { saveAccountNow(); heartbeat(); }
  listen(window, 'pagehide', leaveSave);
  listen(document, 'visibilitychange', () => { if (document.hidden) leaveSave(); });
  every(() => { refreshScores().then(() => checkRaffle()); heartbeat(); }, 20000);
  Object.assign(window.game, { loadAccount, raffleWinner: () => raffleWinner, checkRaffle });
  listen($('togetherBtn'), 'click', () => (shared.active ? stopTogether() : startTogether()));
  Object.assign(window.game, { shared, startTogether, stopTogether, openSocial });
  every(() => { if (shared.active) pollPeers(); }, 1000);


  // ---------- Life & Love Balance mode ----------
  const LIFE_METERS = {
    rel:  { name: 'זוגיות', icon: '❤️', color: '#ff5a7a' },
    fun:  { name: 'כיף', icon: '🎉', color: '#ffd84a' },
    home: { name: 'בית', icon: '🏠', color: '#8ad0ff' },
    work: { name: 'עבודה', icon: '💼', color: '#9a8aff' },
    money:{ name: 'כסף', icon: '💰', color: '#57e389' },
    baby: { name: 'תינוק', icon: '👶', color: '#ff9a5c' },
  };
  const LIFE_LEVELS = [
    { name: 'דייטים', meters: ['rel', 'fun'], week: 55, drain: 3.0, taskEvery: 4.5 },
    { name: 'עוברים לגור יחד', meters: ['rel', 'fun', 'home', 'work'], week: 60, drain: 3.4, taskEvery: 4.0 },
    { name: 'חתונה', meters: ['rel', 'fun', 'home', 'work', 'money'], week: 65, drain: 3.8, taskEvery: 3.4 },
    { name: 'תינוק ראשון', meters: ['rel', 'fun', 'home', 'work', 'money', 'baby'], week: 70, drain: 4.2, taskEvery: 3.0 },
    { name: 'שני ילדים + קריירה', meters: ['rel', 'fun', 'home', 'work', 'money', 'baby'], week: 80, drain: 5.0, taskEvery: 2.3 },
  ];
  const LIFE_TASKLABELS = {
    rel: ['בן/בת הזוג רוצה דייט', 'מריבה קטנה', 'ערב רומנטי?', 'שכחת יום נישואים!'],
    fun: ['משעמם לך', 'בא לך לצאת', 'צריך הפוגה', 'חברים קוראים לבירה'],
    home: ['הכלים נערמים', 'צריך לנקות', 'כביסה!', 'הברז דולף'],
    work: ['הבוס רוצה דוח', 'פגישה דחופה', 'דדליין!', 'מייל בוער'],
    money: ['הגיע חשבון', 'שכר דירה', 'קנייה גדולה', 'הארנק ריק'],
    baby: ['התינוק בוכה', 'צריך להחליף', 'בקבוק!', 'התינוק לא ישן'],
  };
  const life = { active: false, over: false, level: 0, vals: {}, order: [], energy: 100, week: 0, weekLen: 60, strikes: 0, drain: 3, taskEvery: 4, nextTask: 0, tasks: [], minRel: 100, els: {}, loveGain: 0 };
  function lifeCfg(lv) {
    if (lv < LIFE_LEVELS.length) return LIFE_LEVELS[lv];
    const b = LIFE_LEVELS[LIFE_LEVELS.length - 1];
    return { name: 'החיים ממשיכים · גל ' + (lv - LIFE_LEVELS.length + 2), meters: b.meters, week: 80, drain: b.drain + (lv - 4) * 0.6, taskEvery: Math.max(1.4, b.taskEvery - (lv - 4) * 0.15) };
  }
  function buildLifeUI() {
    const grid = $('lifeMeters'); grid.replaceChildren();
    life.els = {};
    for (const id of life.order) {
      const m = LIFE_METERS[id];
      const el = document.createElement('div'); el.className = 'meter';
      el.innerHTML = `<div class="mt"><span>${m.icon} ${m.name}</span><span class="mv"></span></div><div class="mb"><i></i></div>`;
      el.querySelector('.mb > i').style.background = m.color;
      el.onclick = () => actMeter(id);
      grid.appendChild(el);
      life.els[id] = el;
    }
  }
  function startLife(lv = 0) {
    closeShop(); if (run.active) stopRun(); if (sneak.active) stopSneak(); if (fight.active) stopFight(); if (shared.active) stopTogether();
    const cfg = lifeCfg(lv);
    Object.assign(life, { active: true, over: false, level: lv, order: cfg.meters.slice(), energy: 100, week: 0, weekLen: cfg.week, strikes: 0, drain: cfg.drain, taskEvery: cfg.taskEvery, nextTask: 2, tasks: [], minRel: 100, loveGain: 0 });
    life.vals = {}; for (const id of life.order) life.vals[id] = 75;
    $('lifeTasks').replaceChildren();
    buildLifeUI();
    $('lifeTitle').textContent = `💕 שלב ${lv + 1}: ${cfg.name}`;
    $('lifeOver').hidden = true; $('life').hidden = false;
    for (const b of ['shopBtn', 'modeBtn', 'sneakBtn', 'fightBtn', 'togetherBtn', 'socialBtn', 'lifeBtn']) $(b).hidden = true;
    $('lifeBtn').hidden = false; $('lifeBtn').textContent = '🛋️ לסלון';
    talk('תתחיל לנהל את החיים! 💕', 2000);
  }
  function stopLife() {
    life.active = false; $('life').hidden = true;
    for (const b of ['shopBtn', 'modeBtn', 'sneakBtn', 'fightBtn', 'togetherBtn', 'socialBtn', 'lifeBtn']) $(b).hidden = false;
    $('lifeBtn').textContent = '💕 זוגיות';
  }
  function actMeter(id) {
    if (life.over) return;
    if (life.energy < 16) { tones([180, 140], 'sawtooth', 0.08); return; }
    life.energy -= 16; life.vals[id] = Math.min(100, life.vals[id] + 30);
    tones([520 + Math.random() * 120], 'sine', 0.05);
    if (id === 'rel') life.loveGain += 1;
  }
  function spawnTask() {
    const id = life.order[Math.floor(Math.random() * life.order.length)];
    const labels = LIFE_TASKLABELS[id];
    const el = document.createElement('div'); el.className = 'task'; el.style.borderColor = LIFE_METERS[id].color;
    el.innerHTML = `<div class="tl">${LIFE_METERS[id].icon} ${labels[Math.floor(Math.random() * labels.length)]}</div><div class="tring"><i></i></div>`;
    const task = { m: id, t: 6, max: 6, node: el, ring: el.querySelector('.tring > i') };
    el.onclick = () => actTask(task);
    $('lifeTasks').appendChild(el);
    life.tasks.push(task);
  }
  function actTask(task) {
    if (life.over || task.done) return;
    if (life.energy < 12) { tones([180, 140], 'sawtooth', 0.08); return; }
    life.energy -= 12; life.vals[task.m] = Math.min(100, life.vals[task.m] + 48);
    state.coins += 3; if (task.m === 'rel') life.loveGain += 2;
    tones([659, 880], 'sine', 0.05); task.done = true; task.node.remove();
    life.tasks = life.tasks.filter((x) => x !== task);
    updateHud();
  }
  function lifeStrike(id) {
    life.vals[id] = 25; life.strikes++;
    tones([200, 130, 90], 'sawtooth', 0.1); if (navigator.vibrate) navigator.vibrate(50);
    const msgs = { rel: 'בן/בת הזוג כועס!', fun: 'אתה שרוף!', home: 'הבית הרוס!', work: 'הבוס זועם!', money: 'נגמר הכסף!', baby: 'התינוק בהיסטריה!' };
    talk(msgs[id] || 'אוי לא!', 1800);
    if (life.strikes >= 3) lifeEnd(false);
  }
  function lifeEnd(won) {
    life.over = true;
    const lovBonus = life.minRel >= 50 ? 150 : 0;
    const reward = won ? 120 + life.level * 60 + lovBonus : 0;
    if (won) { state.coins += reward; state.stats.loveLevel = (state.stats.loveLevel || 0) + Math.round(life.loveGain / 5); }
    save(); updateHud();
    $('lifeOverTitle').textContent = won ? '💖 שרדת את השבוע!' : '💔 נגמר...';
    $('lifeOverText').textContent = won
      ? `סיימת את "${lifeCfg(life.level).name}"! +${reward} 🪙${lovBonus ? ' (בונוס זוגיות!)' : ''}`
      : `הצטברו 3 משברים ב"${lifeCfg(life.level).name}". החיים קשים!`;
    $('lifeNext').textContent = won ? 'השלב הבא ➡️' : 'נסה שוב 🔁';
    $('lifeOver').hidden = false;
    if (won) { burst(); tones([523, 659, 784, 1046]); } 
  }
  function updateLife(dt) {
    if (life.over) return;
    life.energy = Math.min(100, life.energy + 15 * dt);
    for (const id of life.order) {
      const f = id === 'baby' ? 1.7 : (id === 'rel' ? 0.9 : 1);
      life.vals[id] -= life.drain * f * dt;
      if (id === 'rel') life.minRel = Math.min(life.minRel, life.vals[id]);
      if (life.vals[id] <= 0) lifeStrike(id);
    }
    life.week += dt;
    if (life.week >= life.weekLen) { lifeEnd(true); return; }
    life.nextTask -= dt;
    if (life.nextTask <= 0 && life.tasks.length < 6) { spawnTask(); life.nextTask = life.taskEvery * (0.7 + Math.random() * 0.6); }
    for (let i = life.tasks.length - 1; i >= 0; i--) {
      const tk = life.tasks[i]; tk.t -= dt;
      tk.ring.style.width = Math.max(0, tk.t / tk.max * 100) + '%';
      if (tk.t <= 0) { tk.node.remove(); life.tasks.splice(i, 1); life.vals[tk.m] = Math.max(0, life.vals[tk.m] - 22); }
    }
    // paint
    for (const id of life.order) {
      const v = Math.max(0, life.vals[id]), el = life.els[id];
      el.querySelector('.mb > i').style.width = v + '%';
      el.querySelector('.mv').textContent = Math.round(v) + '%';
      el.classList.toggle('low', v < 25);
    }
    $('lifeWeek').firstElementChild.style.width = (life.week / life.weekLen * 100) + '%';
    $('lifeEnergy').firstElementChild.style.width = life.energy + '%';
    $('lifeStrikes').textContent = '💔'.repeat(life.strikes) + '🤍'.repeat(Math.max(0, 3 - life.strikes));
  }
  listen($('lifeBtn'), 'click', () => (life.active ? stopLife() : startLife(0)));
  Object.assign(window.game, { combo: () => comboMult });
  listen($('lifeNext'), 'click', () => { const won = $('lifeOverTitle').textContent.includes('שרדת'); startLife(won ? life.level + 1 : life.level); });
  listen($('lifeQuit'), 'click', stopLife);
  Object.assign(window.game, { life, startLife, stopLife });

  // ---------- eyes: blink + glance ----------
  const eyeState = { blink: 0, nextBlink: 2, look: new THREE.Vector2(), lookT: new THREE.Vector2(), nextLook: 1.5 };
  function eyeNode(part) { return nodes[`${char}_${part}`]; }
  function updateEyes(dt, t) {
    eyeState.nextLook -= dt;
    if (eyeState.nextLook <= 0) { eyeState.nextLook = 0.7 + Math.random() * 2.2; eyeState.lookT.set((Math.random() - 0.5) * 0.045, (Math.random() - 0.5) * 0.03); }
    eyeState.look.lerp(eyeState.lookT, 1 - Math.exp(-dt * 8));
    eyeState.nextBlink -= dt; let bl = 0;
    if (eyeState.nextBlink <= 0) { eyeState.blink = 0.13; eyeState.nextBlink = 1.4 + Math.random() * 3.5; }
    if (eyeState.blink > 0) { eyeState.blink -= dt; bl = Math.sin(Math.max(0, eyeState.blink) / 0.13 * Math.PI); }
    for (const part of ['PupilR', 'PupilL', 'EyeR', 'EyeL']) {
      const n = eyeNode(part); if (!n) continue;
      if (!n.userData.bp) { n.userData.bp = n.position.clone(); n.userData.bs = n.scale.clone(); }
      n.position.set(n.userData.bp.x + eyeState.look.x, n.userData.bp.y, n.userData.bp.z + eyeState.look.y);
      n.scale.set(n.userData.bs.x, n.userData.bs.y, n.userData.bs.z * (1 - bl * 0.92));
    }
  }

  // ---------- loop ----------
  const clock = new THREE.Clock();
  let tvT = 0;
  function frame() {
    if (!alive) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;

    chill = Math.max(0, chill - dt * 0.12);
    $('chillFill').style.width = `${chill * 100}%`;
    if (ready && !run.active && !sneak.active && !fight.active && !idleSaid && state.equip.tv === 'none' && lastScratch && performance.now() - lastScratch > 7000) {
      idleSaid = true; talk(IDLE_LINES[Math.floor(Math.random() * IDLE_LINES.length)], 2500);
    }

    if (ready) {
      // the TV keeps him scratching on his own
      const tv = findItem('tv', state.equip.tv);
      if (tv.every && !run.active && !sneak.active && !fight.active) {
        autoT += dt;
        if (autoT >= tv.every) { autoT = 0; scratch(innerWidth / 2, innerHeight * 0.55, true); }
        if ((tvT += dt) > 0.1) { tvT = 0; drawTV(t); }
        tvLight.intensity = 2.2 + Math.sin(t * 13) * 0.5 + Math.sin(t * 5.1) * 0.4;
      }

      scratchT = Math.max(0, scratchT - dt);
      const k = Math.min(1, scratchT / 0.12);           // scratch intensity 0..1
      const w = Math.sin(t * 42) * k;
      if (run.active) updateRun(dt, t, w);
      else if (fight.active) updateFight(dt, t);
      else setPose(char, pose, pose, 0, 1 - Math.exp(-dt * 9), w);
      if (sneak.active) updateSneak(dt, t);
      if (shared.active) updateTogether(dt, t);
      const breathe = 1 + Math.sin(t * 1.6) * 0.018;
      nodes[`${char}_Belly`].scale.set(breathe, breathe, 1 + (breathe - 1) * 2.5);
      // the happier he is, the further the head tips back
      const head = nodes[`${char}_Head`];
      head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, -chill * 0.3 + Math.sin(t * 0.8) * 0.03, 0.08);
      head.rotation.z = Math.sin(t * 0.55) * 0.05 + w * 0.015;
      lamp.intensity = 3 + Math.sin(t * 9) * 0.06;
      if (!run.active && !fight.active) {                 // toes tapping / feet wiggle
        for (const sfx of ['R', 'L']) {
          const f = nodes[`${char}_Foot${sfx}`];
          if (f) { if (f.userData.brx === undefined) f.userData.brx = f.rotation.x; f.rotation.x = f.userData.brx + Math.sin(t * 3.2 + (sfx === 'L' ? 1.3 : 0)) * 0.16; }
        }
      }

      // speech bubble follows the head
      head.getWorldPosition(vTmp); vTmp.y += 0.42; vTmp.project(camera);
      const b = $('bubble');
      b.style.left = `${Math.min(Math.max((vTmp.x * 0.5 + 0.5) * innerWidth, 110), innerWidth - 110)}px`;
      b.style.top = `${Math.max((-vTmp.y * 0.5 + 0.5) * innerHeight, 60)}px`;
    }

    if (ready) updateEyes(dt, t);
    if (life.active) updateLife(dt);
    // scratch-combo decay
    if (comboMult > 1 && performance.now() > comboExpiry) { combo = 0; comboMult = 1; }
    const cb = $('combo');
    if (comboMult > 1) { cb.hidden = false; cb.textContent = `🔥 גירבוץ x${comboMult}`; } else cb.hidden = true;
    cb.classList.toggle('hot', comboMult >= 3);
    // TV channel button visible only with a TV equipped, in the lounge
    const showTv = ready && state.equip.tv !== 'none' && !run.active && !sneak.active && !fight.active && !life.active && !shared.active;
    $('tvCh').hidden = !showTv;

    if (confLife > 0) {
      confLife -= dt;
      confP.forEach((c, i) => {
        c.v.y -= 6 * dt; c.v.multiplyScalar(1 - dt * 0.9);
        c.p.addScaledVector(c.v, dt); c.r += c.s * dt;
        dummy.position.copy(c.p); dummy.rotation.set(c.r, c.r * 0.7, c.r * 1.3); dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      });
      confetti.instanceMatrix.needsUpdate = true;
      if (confLife <= 0) confetti.visible = false;
    }

    const d = camera.userData.dist;
    if (fight.active) {
      const wide = camera.aspect > 1, sh = fight.shake;
      camera.position.set(fight.px + (Math.random() - 0.5) * sh, (wide ? 4.4 : 5.4) + (Math.random() - 0.5) * sh, fight.pz + (wide ? 8.4 : 9.8));
      camera.lookAt(fight.px, 0.7, fight.pz - 1.2);
    } else if (sneak.active) {
      const wide = camera.aspect > 1;
      camera.position.set(0.5 + Math.sin(t * 0.3) * 0.15, wide ? 2.3 : 2.9, wide ? 5.7 : 7.0);
      camera.lookAt(0, 1.0, -0.7);
    } else if (shared.active) {
      const wide = camera.aspect > 1;
      camera.position.set(Math.sin(t * 0.22) * 0.25, wide ? 2.6 : 3.4, wide ? 6.4 : 8.0);
      camera.lookAt(0, 0.8, -0.3);
    } else if (!run.active) {
      // in the classroom look down a little more so the table and the ball stay in view
      const inClass = state.equip.place === 'class';
      camera.position.set(Math.sin(t * 0.25) * 0.18, (inClass ? 2.1 : 1.5) + Math.sin(t * 0.4) * 0.03, d);
      camera.lookAt(0, camera.userData.lookY - (inClass ? 0.4 : 0), 0);
    }
    updateSparks(dt);
    if (shakeAmt > 0.001) {
      camera.position.x += (Math.random() - 0.5) * shakeAmt;
      camera.position.y += (Math.random() - 0.5) * shakeAmt;
      shakeAmt *= Math.exp(-dt * 9);
    }
    bloomKick = Math.max(0, bloomKick - dt * 1.8);
    if (bloomPass) bloomPass.strength = 0.12 + bloomKick * 0.9;
    if (hiGfx && composer) composer.render(); else renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  frame();

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    for (const id of timers) clearTimeout(id);
    timers.clear();
    for (const undo of disposers.splice(0)) undo();
    if (window.game) delete window.game;
    renderer.forceContextLoss();
    renderer.dispose();
  };
}
