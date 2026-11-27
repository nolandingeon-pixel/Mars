// 03_menus.js — accueil, pause, paramètres, état de jeu (dépend de CONFIG, Game, Player)
// Game.state : 'menu' | 'playing' | 'paused' — seul ce module le modifie.
const Menus = (() => {
  // ---------- Réglages (persistants) ----------
  const KEY = 'marsExpedition.settings';
  const baseSens = CONFIG.player.sensitivity;
  const DEFAULTS = { sens: 1, exposure: CONFIG.render.exposure };
  const settings = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    for (const k in DEFAULTS) if (Number.isFinite(saved?.[k])) settings[k] = saved[k];
  } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {} };

  function apply() {
    CONFIG.player.sensitivity = baseSens * settings.sens;
    CONFIG.render.exposure = settings.exposure;
    Game.renderer.toneMappingExposure = settings.exposure;
  }

  const SLIDERS = [
    { key: 'sens', label: 'Sensibilité souris', min: 0.3, max: 3, step: 0.05, fmt: v => v.toFixed(2) + '×' },
    { key: 'exposure', label: 'Luminosité', min: 0.4, max: 2, step: 0.05, fmt: v => Math.round(v * 100) + ' %' },
  ];

  // ---------- DOM ----------
  const el = (tag, cls, text, parent) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  };
  const button = (label, onClick, parent, cls = '') => {
    const b = el('button', ('btn ' + cls).trim(), label, parent);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  };

  const style = el('style', null, `
    #crosshair { display: none; }
    body.in-game #crosshair { display: block; }
    #menu { position: fixed; inset: 0; z-index: 10; display: none; align-items: center; padding: 0 8vw;
      color: #e6e9ee; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; user-select: none;
      background: linear-gradient(90deg, rgba(7,9,13,.88) 0%, rgba(7,9,13,.55) 38%, rgba(7,9,13,0) 75%); }
    #menu.open { display: flex; }
    #menu[data-screen=pause] { background: linear-gradient(90deg, rgba(7,9,13,.88), rgba(7,9,13,.5) 45%, rgba(7,9,13,.35)); }
    #menu .panel { display: none; flex-direction: column; gap: 10px; width: min(340px, 100%); }
    #menu .panel.on { display: flex; }
    #menu .title { margin: 0; font-size: clamp(26px, 4vw, 42px); font-weight: 200; letter-spacing: .28em; }
    #menu .tag { margin: 0 0 26px; font-size: 12px; letter-spacing: .24em; text-transform: uppercase; color: #c9957c; }
    #menu .h2 { margin: 0 0 14px; font-size: 18px; font-weight: 300; letter-spacing: .24em; text-transform: uppercase; }
    #menu .hint { margin-top: 22px; font-size: 12px; letter-spacing: .06em; color: #7d8590; }
    #menu .btn { appearance: none; text-align: left; padding: 12px 16px; font: inherit; font-size: 15px; letter-spacing: .08em;
      color: #e6e9ee; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.12); border-radius: 6px;
      cursor: pointer; transition: background .15s, border-color .15s, transform .15s; }
    #menu .btn:hover, #menu .btn:focus-visible { background: rgba(255,255,255,.1); border-color: rgba(214,150,120,.7);
      outline: none; transform: translateX(3px); }
    #menu .btn.ghost { background: none; color: #aab1bb; }
    #menu .row { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; font-size: 13px; letter-spacing: .06em; color: #aab1bb; }
    #menu .top { display: flex; justify-content: space-between; }
    #menu output { color: #e6e9ee; }
    #menu input[type=range] { width: 100%; accent-color: #c9795a; }
    #menu .foot { display: flex; gap: 10px; margin-top: 10px; }
    #menu .foot .btn { flex: 1; text-align: center; }
  `, document.head);

  const root = el('div', null, null, document.body);
  root.id = 'menu';
  const panels = {};
  for (const n of ['main', 'pause', 'settings']) panels[n] = el('div', 'panel', null, root);
  let current = 'main', settingsFrom = 'main';

  function show(name) {
    current = name;
    root.dataset.screen = name;
    root.classList.add('open');
    for (const n in panels) panels[n].classList.toggle('on', n === name);
  }
  const hide = () => root.classList.remove('open');
  const openSettings = (from) => { settingsFrom = from; show('settings'); };

  // Accueil
  el('h1', 'title', 'MARS EXPEDITION', panels.main);
  el('p', 'tag', 'Mission 01 · Décollage', panels.main);
  button('Jouer', () => play(), panels.main);
  button('Paramètres', () => openSettings('main'), panels.main);
  el('p', 'hint', 'ZQSD : se déplacer · Souris : regarder · Échap / P : pause', panels.main);

  // Pause
  el('h2', 'h2', 'Pause', panels.pause);
  button('Reprendre', () => resume(), panels.pause);
  button('Paramètres', () => openSettings('pause'), panels.pause);
  button('Menu principal', () => toMain(), panels.pause, 'ghost');

  // Paramètres
  const sp = panels.settings;
  el('h2', 'h2', 'Paramètres', sp);
  const controls = {};
  for (const s of SLIDERS) {
    const row = el('div', 'row', null, sp);
    const top = el('div', 'top', null, row);
    el('span', null, s.label, top);
    const out = el('output', null, '', top);
    const input = el('input', null, null, row);
    Object.assign(input, { type: 'range', min: s.min, max: s.max, step: s.step });
    input.addEventListener('input', () => { settings[s.key] = +input.value; refresh(); apply(); save(); });
    controls[s.key] = { s, input, out };
  }
  function refresh() {
    for (const k in controls) {
      const { s, input, out } = controls[k];
      input.value = settings[k];
      out.textContent = s.fmt(settings[k]);
    }
  }
  const fsBtn = button('', () => toggleFullscreen(), sp);
  const updateFs = () => { fsBtn.textContent = 'Plein écran : ' + (document.fullscreenElement ? 'activé' : 'désactivé'); };
  const toggleFullscreen = () => Promise.resolve(
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(),
  ).catch(() => {});
  document.addEventListener('fullscreenchange', updateFs);
  const foot = el('div', 'foot', null, sp);
  button('Réinitialiser', () => {
    Object.assign(settings, DEFAULTS);
    if (document.fullscreenElement) toggleFullscreen();
    refresh(); apply(); save();
  }, foot, 'ghost');
  button('Retour', () => show(settingsFrom), foot);

  // ---------- États ----------
  const fade = document.getElementById('fade');
  const lock = () => Promise.resolve(Game.renderer.domElement.requestPointerLock()).catch(() => {});
  let pausedAt = 0, camFrom = null, camBlend = 1;

  function setState(s) {
    Game.state = s;
    document.body.classList.toggle('in-game', s === 'playing');
  }
  function play() {
    Player.reset();
    fade.style.transition = 'none';           // noir immédiat, puis réveil progressif
    fade.style.opacity = 1;
    void fade.offsetWidth;
    fade.style.transition = '';
    fade.style.opacity = 0;
    setState('playing');
    hide();
    lock();
  }
  function pause() {
    if (Game.state !== 'playing') return;
    pausedAt = performance.now();
    Player.vel.set(0, 0, 0);          // pas d'élan résiduel à la reprise
    Player.keys = {};
    setState('paused');
    show('pause');
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function resume() {
    if (Game.state !== 'paused') return;
    setState('playing');
    hide();
    lock();
  }
  function toMain() {
    camFrom = { pos: Game.camera.position.clone(), quat: Game.camera.quaternion.clone() };
    camBlend = 0;                     // transition douce vers la vue du menu
    setState('menu');
    Player.reset();
    show('main');
  }

  // Échap (pointer lock perdu) et alt-tab → pause ; P → pause / reprise
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && Game.state === 'playing') pause();
  });
  document.addEventListener('pointerlockerror', () => { if (Game.state === 'playing') pause(); });
  addEventListener('keydown', (ev) => {
    if (ev.repeat || (ev.code !== 'Escape' && ev.code !== 'KeyP')) return;
    const esc = ev.code === 'Escape';
    if (Game.state === 'playing') {
      if (!esc) pause();
    } else if (Game.state === 'paused') {
      if (esc && performance.now() - pausedAt < 300) return;   // même appui que la sortie du pointer lock
      current === 'settings' ? show(settingsFrom) : resume();
    } else if (esc && current === 'settings') show('main');
  });

  // Arrière-plan du menu : lente dérive de caméra dans la chambre
  Game.onIdle = (dt, t) => {
    if (Game.state !== 'menu') return;                          // en pause : image figée
    const s = CONFIG.player.start, cam = Game.camera;
    cam.position.set(s.x, CONFIG.player.eye + Math.sin(t * 0.4) * 0.004, s.z);
    cam.rotation.set(0, s.yaw + Math.sin(t * 0.12) * 0.3, 0);
    if (camFrom && camBlend < 1) {
      camBlend = Math.min(1, camBlend + dt / 0.9);
      const e = 1 - Math.pow(1 - camBlend, 3), toPos = cam.position.clone(), toQuat = cam.quaternion.clone();
      cam.position.lerpVectors(camFrom.pos, toPos, e);
      cam.quaternion.copy(camFrom.quat).slerp(toQuat, e);
    }
  };

  refresh(); updateFs(); apply();
  setState('menu');
  show('main');
  return { settings, show, pause, resume };
})();
