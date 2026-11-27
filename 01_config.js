// 01_config.js — réglages globaux (pas d'import : scope partagé avec les autres modules)
const CONFIG = {
  render: { fov: 70, far: 600, maxPixelRatio: 2, exposure: 1.0 },
  room: { w: 5, d: 4, h: 2.8 },                 // mètres : x, z, y
  player: {
    eye: 1.65, radius: 0.3,
    speed: 2.4,                                  // pas de sprint
    accel: 9, friction: 7,                       // inertie du déplacement (plus haut = plus nerveux)
    sensitivity: 0.0022, pitchLimit: 1.5,
    start: { x: -0.7, z: 0.9, yaw: -0.33 },
  },
  cam: {
    lookSmooth: 28,                              // inertie souris (plus bas = plus de glisse)
    bobRate: 2.2, bobY: 0.03, bobX: 0.018, bobRoll: 0.004,   // balancement à la marche
    strafeRoll: 0.006,                           // inclinaison en pas chassé
    breathFreq: 0.25, breathPos: 0.004, breathPitch: 0.003,  // respiration
  },
  intro: { duration: 4, startEye: 0.85, startPitch: 0.55 },  // réveil : on se redresse du lit
  light: { hemi: 0.45, ceiling: 14, dawn: 5, lamp: 3, sun: 20000 },
  assets: { dir: 'assets/' },
  launch: {                                       // base vue par le hublot (unités du kit : 1 = une tuile, × scale)
    pos: { x: 37, y: -3, z: -110 }, scale: 3, haze: '#e8a07a',
    rocketY: 0.1,                                 // dessus du pas de tir
    rocket: ['rocket_baseA', 'rocket_finsA', 'rocket_fuelA', 'rocket_sidesA', 'rocket_fuelA', 'rocket_sidesA', 'rocket_topA'], // bas → haut, empilées automatiquement
    layout: [                                     // [fichier, x, y, z, rotY]
      ['platform_large', 0, 0, 0],
      ...[-1.5, -0.5, 0.5, 1.5].flatMap(x => [-1.5, -0.5, 0.5, 1.5]
        .filter(z => Math.abs(x) > 1 || Math.abs(z) > 1).map(z => ['platform_center', x, 0, z])),
      ...[0, 1, 2, 3, 4].map(i => ['supports_high', 1.9, i, 0]),   // tour de service
      ['structure_closed', 1.9, 5, 0],
      ['pipe_straight', 1.0, 3, 0, Math.PI / 2],                  // passerelle tour → fusée
      ['pipe_straight', 3.2, 0, 0, Math.PI / 2], ['pipe_straight', 4.2, 0, 0, Math.PI / 2],
      ['pipe_supportHigh', 3.7, 0, 0.7],
      ['structure_closed', 5.6, 0, 0], ['structure_closed', 5.6, 1, 0], ['structure_closed', 5.6, 0, 1],
      ['structure_closed', -3.4, 0, -0.5], ['structure_closed', -3.4, 0, 0.5], ['supports_low', -4.4, 0, 0],
    ],
  },
  mars: { models: {                               // registre (chargé seulement via Mars.activate / Mars.spawn)
    terrain: ['terrain', 'terrain_side', 'terrain_sideCorner', 'terrain_sideCornerInner'],
    craters: ['craterLarge'],
    rocks: ['rock', 'rock_largeA'],
    props: ['rover', 'machine_generator', 'satelliteDish_large', 'barrels'],
  } },                    // ex : Assets.loadGLB(CONFIG.assets.dir + 'x.glb')
};
