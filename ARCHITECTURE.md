# Mars Expedition — Architecture
FPS 3D (Three.js r160, CDN) livré en un seul `index.html`.

## Build
`python build.py` : `template.html` + `modules/*.js` (ordre alphabétique) → `index.html` (marqueur `/*__MODULES__*/`).

## Règles
- Pas d'`import` dans les modules : un seul `<script type="module">`, scope partagé (`THREE`, `GLTFLoader` importés par le template).
- Un module = une responsabilité, préfixé d'un numéro (ordre d'exécution).
- Un objet global par système (`CONFIG`, `Game`, `Player`, `Assets`, `Menus`).
- Valeurs réglables dans `CONFIG`. Systèmes via `Game.onUpdate((dt, t) => …)`.
- `Game.state` = `menu` | `playing` | `paused` (modifié seulement par `03_menus.js`) ; hors `playing`, la boucle appelle `Game.onIdle`.
- Collisions : `Game.colliders.push({ minX, maxX, minZ, maxZ })`.
- `.glb` dans `assets/` via `Assets.loadGLB` / `Assets.place` (serveur local requis).

## Modules
| Fichier | Rôle |
|---|---|
| `01_config.js` | `CONFIG` |
| `02_scene.js` | rendu, chambre, joueur FPS + caméra, boucle |
| `03_menus.js` | accueil, pause, paramètres (sauvegardés en localStorage) |
| `04+` (à venir) | interactions/HUD, station/fusée, accident, Mars, survie |

Contrôles : ZQSD (touches physiques WASD) + souris ; Échap / P = pause.
