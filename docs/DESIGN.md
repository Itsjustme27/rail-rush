# RAIL RUSH — how the game is put together
Playable 3D arcade racer in ONE offline HTML file. Alpine valley after rain, golden hour,
freight trains on masonry viaducts, tunnel -> cliff road -> race across freight-wagon decks -> smash a barrier -> tanker explosion and jump over a broken bridge -> oncoming red express ->
leap down to a wet mountain serpentine, drift -> lakeside stone bridge -> finish. Point to point, 4.4 km, ~90 s. Player + 4 rivals (the five supplied supercars). Modes: race, time attack with ghost. Rewind.
Target machine: ordinary laptop, INTEGRATED GPU, Chrome/Edge/Firefox, 1080p, 60 fps on "medium". UI language English by default, Ukrainian in Settings. UI/UX inspired by the Forza Horizon series, but every
graphic, name, font and text is our own (no logos, no copied assets).

## Conventions
Metres, seconds, Y up. Route coordinates (s along, d across, + = LEFT). heading h: forward=(sin h,0,cos h), left=(cos h,0,-sin h). At h=0 forward=+Z, left=+X. Car model: nose +Z, left +X.
`src/track.js` is the single source of truth for the route (at, point, height, project, ramp, inGap, SECTIONS, TUNNEL, VIADUCT1, GAP, VIADUCT2, RAMP1, RAMP2, DROP2, BRIDGE, RAIL_D, EXPRESS, TANKER, BARRIER_S,
SOLIDS, PROPS, START, FINISH). Physics drives exactly on `height(s,d)` for |d|<=hw(s)+1.2 and hits an invisible wall at |d| = hw(s)+1.2 (guard rail, tunnel wall, deck kerb must stand exactly there: inner face at hw+1.2).
Whatever is drawn as road/deck must coincide with height() within 1 cm and must not stick out above it. Do not change track.js; ask the lead.
Three.js r188, ES modules, esbuild. `src/core/shared.js`: `lit()` material factory (read its comment), shared uniforms U, GLSL helpers hash21/vnoise/fbm. `src/core/render.js`: R (scene, casters, addCaster, camera, q = quality tier, TIERS).
`src/core/sky.js`: PRESETS golden/storm/night. Everything opaque uses lit(). Transparent things: blendKeepAlpha (premultiplied colour). Linear HDR colours; albedo of asphalt ~.03, stone ~.2, snow ~.75. Vertex attribute `color` is vec4
(rgb albedo tint, a free use) unless `color:false`. `spec:true` costs a cube lookup: only for wet road, metal, glass. `s.refl` (0..1) turns on screen-space reflections (road puddles, wet decks).
No external files or network. No textures from the internet; make detail procedurally (GLSL noise, or small canvas/DataTexture made at load).
## Budgets (whole frame, tier medium, any point of the route)
total <= 260 draw calls and <= 450k triangles incl. shadows: world <= 80 calls / 170k tris, trains+fx <= 40 calls / 60k tris, cars <= 30 calls / 120k tris, shadow pass <= 60 calls / 100k tris.
Merge geometry per material into chunks along s (100-200 m) with correct bounding spheres so frustum culling works; use InstancedMesh for repeated things; no per-frame allocations; fragment shaders short (<= 3 noise calls in large areas, no loops of texture reads).
Set mesh.matrixAutoUpdate=false for static things. Loading (building geometry) <= 2.5 s on a laptop for the whole world, so <= ~4 s in this container; yield to the loading screen between steps (`await progress(0..1)`).
## Frame state (passed every frame to world.update(f) and fx.update(f))
f = { t: race clock (s, runs BACKWARDS while the player rewinds), dt, s: player's s, camera, cam: camera position, preset,
  ev: { boom: time the tanker blew | Infinity, express: time the express was triggered | Infinity },
  hits: { [propId]: {t, x,y,z (position at impact), vx,vy,vz (velocity given to the prop), w (spin seed 0..1)} },
  cars: [ {s,d,x,y,z,h,vx,vy,vz,speed,slipAngle,onGround,brake,throttle,landT (time of last landing), wheels:[FL,FR,RL,RR]{x,y,z contact point, slip 0..1, contact}} ]  // [0] = player }
Everything that depends on events (barrier pieces, explosion, collapsing masonry, express) MUST be a pure function of f.t and f.ev/f.hits, so rewind works. Small particles (spray, smoke, sparks) may be stateful: fx.reset() clears them.
## Modules
- core and game flow: core/*, track.js, cars_data.js, cars.js + tools/cars, physics.js, game.js, main.js, build.mjs, dev.js, tools/devbuild.mjs, tools/shot.cjs
- world: src/world/** -> `export async function createWorld({R,U,THREE,T,lit}, progress) -> {update(f), setPreset(id), setQuality(q), terrainHeight(x,z)}` : terrain, forest, rocks, road surface, guard rails, tunnel, viaducts, stone bridge, yard, lake, village, start/finish gantries, lamps
- trains and effects: src/fx/** -> `export async function createFx({R,U,THREE,T,lit}, progress) -> {update(f), setPreset(id), setQuality(q), reset()}` : freight wagons whose decks are the route s 1480..1990, containers (SOLIDS), express, tanker, explosion, collapse, PROPS, tyre spray/smoke/sparks/skid marks, rain
- audio: src/audio/** + tools/audio/** + assets/snd_* -> `createAudio(loadAsset)`
- interface: src/ui/** -> `createUI(root, api)`
## Testing
Browser tests need Playwright with Chromium (`npm i -g playwright`, then `export NODE_PATH=$(npm root -g)`). They work without a graphics card (software WebGL, slow).

- `node tools/test_physics.mjs`, `node tools/test_human.mjs`, `node tools/test_contact.mjs`: driving model, no browser
- `node tools/test_game.cjs $PWD/dist/Rail-Rush.html`: whole flow, 24 checks
- `node tools/test_cars.cjs $PWD/dist/Rail-Rush.html "aurel:golden:1"`: a full race, car:conditions:difficulty
- `node tools/test_maps.cjs $PWD/dist/Rail-Rush.html .scratch/maps tokyo`: one map (rail, tokyo, alpine, desert) from the menu to the results: spawn, barriers, camera, effects, sounds, clean-up
- `node tools/test_ui.cjs $PWD/dist/Rail-Rush.html .scratch/ui 1366x768 en`: every screen
- `test_res`, `test_adapt`, `test_lang`, `test_first`: resolution, automatic quality, language, first start and gamepad
- `node tools/world_check.mjs`: nothing of the scenery reaches into the road
