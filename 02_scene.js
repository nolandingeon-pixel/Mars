// 02_scene.js — rendu, chambre de la station, joueur FPS, boucle (dépend de THREE, GLTFLoader, CONFIG)
const Game = {
  updaters: [],
  colliders: [],
  time: 0,
  state: 'menu',   // 'menu' | 'playing' | 'paused' (piloté par 03_menus.js)
  onIdle: null,    // hook (dt, t) appelé hors jeu : menu / pause
  onUpdate(fn) { this.updaters.push(fn); },
};

// ---------- Rendu ----------
Game.scene = new THREE.Scene();
Game.scene.background = new THREE.Color(0x000000);
Game.camera = new THREE.PerspectiveCamera(CONFIG.render.fov, innerWidth / innerHeight, 0.05, CONFIG.render.far);
Game.camera.rotation.order = 'YXZ';
Game.renderer = new THREE.WebGLRenderer({ antialias: true });
Game.renderer.setPixelRatio(Math.min(devicePixelRatio, CONFIG.render.maxPixelRatio));
Game.renderer.setSize(innerWidth, innerHeight);
Game.renderer.shadowMap.enabled = true;
Game.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
Game.renderer.toneMapping = THREE.ACESFilmicToneMapping;
Game.renderer.toneMappingExposure = CONFIG.render.exposure;
document.getElementById('app').appendChild(Game.renderer.domElement);
addEventListener('resize', () => {
  Game.camera.aspect = innerWidth / innerHeight;
  Game.camera.updateProjectionMatrix();
  Game.renderer.setSize(innerWidth, innerHeight);
});

// ---------- Chargement .glb ----------
const Assets = {
  loader: new GLTFLoader(),
  cache: new Map(),
  loadGLB(url) {
    if (!this.cache.has(url)) {
      this.cache.set(url, new Promise((ok, ko) => this.loader.load(url, ok, undefined, ko)));
    }
    return this.cache.get(url);
  },
  // center : XZ au centre, base à y=0 (les .glb Kenney ont l'origine décalée) ; size dans obj.userData.size
  async place(url, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, parent = Game.scene, center = true, shadows = true } = {}) {
    const model = (await this.loadGLB(url)).scene.clone(true);
    const obj = new THREE.Group();
    if (center) {
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model), c = box.getCenter(new THREE.Vector3());
      model.position.x -= c.x; model.position.y -= box.min.y; model.position.z -= c.z;
      obj.userData.size = box.getSize(new THREE.Vector3());
    }
    model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = shadows; });
    obj.add(model);
    obj.position.set(...pos);
    obj.rotation.set(...rot);
    obj.scale.setScalar(scale);
    parent.add(obj);
    return obj;
  },
};

// ---------- Chambre ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

function panelTex(base, line, repeat) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = line; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = line;
    for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) g.fillRect(x - 2, y - 2, 4, 4);
  }, repeat);
}

function box(sx, sy, sz, x, y, z, color, { collide = false, rough = 0.7, metal = 0.1, emissive = 0x000000, shadow = true } = {}) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive }),
  );
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  Game.scene.add(m);
  if (collide) Game.colliders.push({ minX: x - sx / 2, maxX: x + sx / 2, minZ: z - sz / 2, maxZ: z + sz / 2 });
  return m;
}

function buildRoom() {
  const { w, d, h } = CONFIG.room;
  const L = CONFIG.light;
  const face = (tex, rough = 0.8, metal = 0.1) =>
    new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: metal, side: THREE.BackSide });
  const wall = (r) => face(panelTex('#c4ced8', '#9aa7b4', r));
  // ordre des faces BoxGeometry : +x, -x, +y (plafond), -y (sol), +z, -z
  const room = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
    wall([d, h]), wall([d, h]),
    face(panelTex('#dfe6ec', '#b5c0ca', [w, d])),
    face(panelTex('#4a5058', '#3a4046', [w, d]), 0.55, 0.3),
    wall([w, h]), Object.assign(wall([w, h]), { visible: false }),   // -z : ouverture du hublot
  ]);
  room.position.y = h / 2;
  room.receiveShadow = true;
  Game.scene.add(room);

  // fenêtre (mur nord) : vraie ouverture sur la base de lancement (voir buildLaunchSite)
  const winX = 0.3, winY = 1.6, winW = 1.4, winH = 0.9, winZ = -d / 2;
  const x0 = winX - winW / 2, x1 = winX + winW / 2, y0 = winY - winH / 2, y1 = winY + winH / 2;
  const seg = (a, b, c, e) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, e - c),
      new THREE.MeshStandardMaterial({ map: panelTex('#c4ced8', '#9aa7b4', [b - a, e - c]), roughness: 0.8, metalness: 0.1 }));
    m.position.set((a + b) / 2, (c + e) / 2, winZ);
    m.receiveShadow = true;
    Game.scene.add(m);
  };
  seg(-w / 2, x0, 0, h); seg(x1, w / 2, 0, h); seg(x0, x1, y1, h); seg(x0, x1, 0, y0);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH),
    new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.05, depthWrite: false }));
  glass.position.set(winX, winY, winZ + 0.02);
  Game.scene.add(glass);
  const fz = winZ + 0.04, fc = 0x2a2f36;
  box(winW + 0.12, 0.06, 0.2, winX, y1 + 0.03, fz, fc, { metal: 0.5 });
  box(winW + 0.12, 0.06, 0.2, winX, y0 - 0.03, fz, fc, { metal: 0.5 });
  box(0.06, winH, 0.2, x0 - 0.03, winY, fz, fc, { metal: 0.5 });
  box(0.06, winH, 0.2, x1 + 0.03, winY, fz, fc, { metal: 0.5 });

  // porte (mur sud, décorative)
  box(1.0, 2.1, 0.05, 0.9, 1.05, d / 2 - 0.025, 0x8a949c, { metal: 0.5 });
  box(0.05, 1.9, 0.02, 0.35, 1.05, d / 2 - 0.06, 0x2fe08a, { emissive: 0x2fe08a, shadow: false });

  // lit (mur ouest)
  box(1.0, 0.35, 2.0, -2.0, 0.175, -0.9, 0x39424c, { collide: true });
  box(0.94, 0.14, 1.94, -2.0, 0.42, -0.9, 0xe9eef2, { rough: 0.95 });
  box(0.7, 0.1, 0.35, -2.0, 0.54, -1.65, 0xffffff, { rough: 0.95 });
  box(0.96, 0.06, 1.1, -2.0, 0.52, -0.4, 0x3d5f8a, { rough: 0.95 });

  // bureau + écran + lampe (mur nord)
  box(1.4, 0.05, 0.6, 1.7, 0.75, -1.7, 0x6b7480, { collide: true, metal: 0.3 });
  box(0.05, 0.72, 0.6, 1.025, 0.36, -1.7, 0x3a4048);
  box(0.05, 0.72, 0.6, 2.375, 0.36, -1.7, 0x3a4048);
  box(0.5, 0.3, 0.03, 1.8, 1.05, -1.95, 0x9fd0ff, { emissive: 0x2a6aa8, shadow: false });
  box(0.12, 0.12, 0.12, 1.25, 0.84, -1.8, 0xffe2b0, { emissive: 0xffc070, shadow: false });

  // armoire (mur est)
  box(0.6, 2.0, 0.9, 2.2, 1.0, 0.4, 0x7d8790, { collide: true, metal: 0.4 });

  // plafonnier + lumières
  box(1.6, 0.04, 0.5, 0, h - 0.02, 0.2, 0xffffff, { emissive: 0xffffff, shadow: false });
  Game.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x30343a, L.hemi));
  const ceil = new THREE.PointLight(0xdfeaff, L.ceiling, 12, 2);
  ceil.position.set(0, h - 0.3, 0.2);
  ceil.castShadow = true;
  ceil.shadow.mapSize.set(1024, 1024);
  ceil.shadow.bias = -0.0005;
  ceil.shadow.normalBias = 0.02;
  Game.scene.add(ceil);
  const dawn = new THREE.PointLight(0xffa066, L.dawn, 6, 2);
  dawn.position.set(winX, winY, winZ + 0.5);
  Game.scene.add(dawn);
  const lamp = new THREE.PointLight(0xffc070, L.lamp, 3, 2);
  lamp.position.set(1.25, 0.95, -1.7);
  Game.scene.add(lamp);
}
buildRoom();

// ---------- Base de lancement (vue par le hublot) ----------
const Launch = { group: new THREE.Group(), fallback: new THREE.Group(), ready: false };

function buildLaunchSite() {
  const L = CONFIG.launch, p = L.pos, dir = CONFIG.assets.dir + 'space-kit/';
  Game.scene.fog = new THREE.Fog(L.haze, 80, 320);

  // ciel (dégradé, horizon = couleur de brume) + sol
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), new THREE.MeshBasicMaterial({
    map: canvasTex(4, 512, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      [[0, '#0d1b40'], [0.3, '#2b3f78'], [0.46, '#c4685f'], [0.5, L.haze], [1, L.haze]].forEach(([t, c]) => gr.addColorStop(t, c));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }),
    side: THREE.BackSide, fog: false, depthWrite: false,
  }));
  sky.renderOrder = -1;
  Game.scene.add(sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: 0x6b6256, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = p.y - 0.05;
  Game.scene.add(ground);

  // soleil levant : projecteur étroit sur la base (n'éclaire pas la chambre)
  const sun = new THREE.SpotLight(0xffc08a, CONFIG.light.sun, 0, 0.45, 0.6, 2);
  sun.position.set(p.x - 35, p.y + 45, p.z + 55);
  sun.target = Launch.group;
  Game.scene.add(sun);

  Launch.group.position.set(p.x, p.y, p.z);
  Launch.group.scale.setScalar(L.scale);
  Game.scene.add(Launch.group);

  // décor de secours (primitives) tant que les .glb ne sont pas tous chargés
  const mat = new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.7 });
  const part = (geo, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); Launch.fallback.add(o); };
  part(new THREE.BoxGeometry(4, 0.1, 4), 0, 0.05, 0);
  part(new THREE.CylinderGeometry(0.5, 0.5, 5.3, 12), 0, 2.75, 0);
  part(new THREE.ConeGeometry(0.5, 0.8, 12), 0, 5.8, 0);
  part(new THREE.BoxGeometry(0.8, 5.1, 0.8), 1.9, 2.55, 0);
  Launch.group.add(Launch.fallback);

  const opts = (x, y, z, ry = 0) => ({ pos: [x, y, z], rot: [0, ry, 0], parent: Launch.group, shadows: false });
  const jobs = L.layout.map(([f, x, y, z, ry]) => Assets.place(dir + f + '.glb', opts(x, y, z, ry)));
  L.rocket.forEach(f => Assets.loadGLB(dir + f + '.glb').catch(() => {}));   // préchargement en parallèle
  jobs.push((async () => {                                                   // fusée : hauteurs mesurées, empilage auto
    let y = L.rocketY;
    for (const f of L.rocket) y += (await Assets.place(dir + f + '.glb', opts(0, y, 0))).userData.size.y;
  })());
  Promise.allSettled(jobs).then(rs => {
    Launch.ready = rs.every(r => r.status === 'fulfilled');
    Launch.fallback.visible = !Launch.ready;
    if (!Launch.ready) console.warn('[Launch] .glb manquants : décor de secours conservé (ouvrir via un serveur local : python -m http.server)');
  });
}
buildLaunchSite();

// ---------- Mars : registre prêt à l'emploi (masqué ; rien n'est chargé avant activate / spawn) ----------
const Mars = {
  group: new THREE.Group(),
  active: false,
  spawned: [],
  url: (name) => CONFIG.assets.dir + 'space-kit/' + name + '.glb',
  names() { return Object.values(CONFIG.mars.models).flat(); },
  preload() { return Promise.allSettled(this.names().map(n => Assets.loadGLB(this.url(n)))); },
  async spawn(name, opts = {}) {                       // ex : Mars.spawn('rover', { pos: [2, 0, -3], scale: 2 })
    const obj = await Assets.place(this.url(name), { ...opts, parent: this.group });
    this.spawned.push(obj);
    return obj;
  },
  async activate() { this.active = this.group.visible = true; await this.preload(); },
  deactivate() { this.active = this.group.visible = false; },
  clear() { this.spawned.forEach(o => o.removeFromParent()); this.spawned.length = 0; },
};
Mars.group.name = 'mars';
Mars.group.visible = false;
Game.scene.add(Mars.group);

// ---------- Joueur FPS ----------
const Player = {
  pos: new THREE.Vector3(CONFIG.player.start.x, 0, CONFIG.player.start.z),
  vel: new THREE.Vector3(),
  yaw: CONFIG.player.start.yaw, yawT: CONFIG.player.start.yaw,
  pitch: 0, pitchT: 0, roll: 0,
  phase: 0, bobAmt: 0, intro: 0,
  keys: {}, locked: false,
};

Player.reset = function () {
  const s = CONFIG.player.start;
  this.pos.set(s.x, 0, s.z);
  this.vel.set(0, 0, 0);
  this.yaw = this.yawT = s.yaw;
  this.pitch = this.pitchT = this.roll = this.phase = this.bobAmt = this.intro = 0;
  this.keys = {};
};

function blocked(x, z) {
  const r = CONFIG.player.radius, { w, d } = CONFIG.room;
  if (Math.abs(x) > w / 2 - r || Math.abs(z) > d / 2 - r) return true;
  return Game.colliders.some(b => {
    const cx = Math.max(b.minX, Math.min(x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
    return (x - cx) ** 2 + (z - cz) ** 2 < r * r;
  });
}

Player.update = function (dt, t) {
  const P = this, pl = CONFIG.player, cam = CONFIG.cam, it = CONFIG.intro;
  const down = (...codes) => codes.some(c => P.keys[c]);
  const damp = (k) => 1 - Math.exp(-k * dt);

  // intro (réveil) : ne progresse que souris capturée
  if (P.locked) P.intro = Math.min(P.intro + dt, it.duration);
  const e = 1 - Math.pow(1 - P.intro / it.duration, 3);
  const canMove = P.locked && P.intro >= it.duration * 0.85;

  // regard avec inertie
  P.yaw += (P.yawT - P.yaw) * damp(cam.lookSmooth);
  P.pitch += (P.pitchT - P.pitch) * damp(cam.lookSmooth);
  const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw);

  // déplacement (touches physiques : ZQSD sur AZERTY, WASD sur QWERTY)
  const f = canMove ? (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0) : 0;
  const s = canMove ? (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0) : 0;
  let wx = -sy * f + cy * s, wz = -cy * f - sy * s;
  const len = Math.hypot(wx, wz);
  if (len > 1) { wx /= len; wz /= len; }
  const k = damp(len > 0 ? pl.accel : pl.friction);
  P.vel.x += (wx * pl.speed - P.vel.x) * k;
  P.vel.z += (wz * pl.speed - P.vel.z) * k;

  const nx = P.pos.x + P.vel.x * dt;
  if (!blocked(nx, P.pos.z)) P.pos.x = nx; else P.vel.x = 0;
  const nz = P.pos.z + P.vel.z * dt;
  if (!blocked(P.pos.x, nz)) P.pos.z = nz; else P.vel.z = 0;

  // effets de caméra
  const speed = Math.hypot(P.vel.x, P.vel.z);
  P.bobAmt += (Math.min(speed / pl.speed, 1) - P.bobAmt) * damp(8);
  P.phase += speed * dt * cam.bobRate;
  const bobY = Math.sin(P.phase * 2) * cam.bobY * P.bobAmt;
  const bobX = Math.cos(P.phase) * cam.bobX * P.bobAmt;
  const breath = Math.sin(t * cam.breathFreq * Math.PI * 2) * (1 - 0.5 * P.bobAmt);
  const strafe = P.vel.x * cy - P.vel.z * sy;
  const rollT = -strafe * cam.strafeRoll + Math.cos(P.phase) * cam.bobRoll * P.bobAmt;
  P.roll += (rollT - P.roll) * damp(10);

  const eye = THREE.MathUtils.lerp(it.startEye, pl.eye, e);
  Game.camera.position.set(
    P.pos.x + cy * bobX,
    eye + bobY + breath * cam.breathPos,
    P.pos.z - sy * bobX,
  );
  Game.camera.rotation.set(P.pitch + (1 - e) * it.startPitch + breath * cam.breathPitch, P.yaw, P.roll);
};

// ---------- Entrées ----------
document.addEventListener('pointerlockchange', () => {
  Player.locked = document.pointerLockElement === Game.renderer.domElement;
  Player.ignoreMouse = 3;   // 1ers événements après verrouillage : deltas parasites (saut de caméra)
});
document.addEventListener('mousemove', (ev) => {
  if (!Player.locked) return;
  if (Player.ignoreMouse > 0) { Player.ignoreMouse--; return; }
  if (Math.abs(ev.movementX) > 200 || Math.abs(ev.movementY) > 200) return;
  const pl = CONFIG.player;
  Player.yawT -= ev.movementX * pl.sensitivity;
  Player.pitchT = THREE.MathUtils.clamp(Player.pitchT - ev.movementY * pl.sensitivity, -pl.pitchLimit, pl.pitchLimit);
});
addEventListener('keydown', (ev) => { Player.keys[ev.code] = true; });
addEventListener('keyup', (ev) => { Player.keys[ev.code] = false; });
addEventListener('blur', () => { Player.keys = {}; });

// ---------- Boucle ----------
const clock = new THREE.Clock();
Game.renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (Game.state === 'playing') {
    Game.time += dt;
    Player.update(dt, Game.time);
    for (const fn of Game.updaters) fn(dt, Game.time);
  } else if (Game.onIdle) Game.onIdle(dt, clock.elapsedTime);
  Game.renderer.render(Game.scene, Game.camera);
});
