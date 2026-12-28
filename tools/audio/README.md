# Vehicle audio

All engine sound is synthesised. There are no recordings of real cars in this project.

## How it works

`src/game.js` sends one state per frame (revs, throttle, brake, gear, speed, slip, camera, surroundings) to `AudioManager.update()`.

| Module in `src/audio/` | Job |
| --- | --- |
| `AudioManager.js` | Loading, volume buses, scenes, tunnel and valley reverb, rivals |
| `VehicleAudioProfiles.js` | **Every car-specific setting**, one profile per car |
| `EngineAudio.js` | Starter, flywheel, clutch, shifts, rev-matching, load; mixes the six layers |
| `EngineSynth.js` | Runs the live model in one AudioWorklet node per engine |
| `CombustionDsp.js`, `ElectricDsp.js` | Cylinder-by-cylinder engine, electric motors |
| `ExhaustAudio.js`, `IntakeAudio.js`, `InductionAudio.js`, `TransmissionAudio.js` | The other layers of the model |
| `Backfire.js` | Decides when the exhaust pops (revs, throttle change, load, gear, unburnt mixture, exhaust heat). One event drives sound and flame |
| `BackfireAudio.js` | The sound of a pop, computed anew every time |
| `EngineSamples.js` | Pre-rendered loops: rivals, and browsers without AudioWorklet |
| `AudioEffects.js`, `SpatialAudio.js`, `MusicPlayer.js` | Effects, distance and Doppler, music |
| `AudioLab.js`, `TestCases.js` | Sound lab (F8 in the game) and its test conditions |

The DSP modules are sent to the worklet as text, so they may only use their arguments.

## Exhaust pops and flames

`game.js` runs one `Backfire` per car. Each event goes to `audio.backfire()` and to `src/fx/flames.js` in the same frame. All settings are in the `backfire` section of the profile: chances, number and rate of pops, level, bass, treble, body, flame size, time and colours, and `tips`, the ends of the tailpipes in the car model. `backfire: null` (electric cars) turns it off. The sound follows the effects volume.

Checks: `node tools/test_backfire.mjs` (when it happens) and `node tools/test_flames.cjs /absolute/path/Rail-Rush.html OUT` (outlets, same frame, pictures).

## Add or change a car

1. Edit or copy a profile in `VehicleAudioProfiles.js`. Set `boost` for a turbo or supercharger; see `reference_turbo4`.
2. Run `node tools/audio/calibrate.mjs`. It measures each layer and rewrites `EngineCalibration.js`.
3. Check it: `node tools/audio/bench.mjs OUT`, then `python3 tools/audio/bench_report.py OUT`.
4. Listen in the sound lab.

`node tools/test_audio.cjs /absolute/path/Rail-Rush.html` tests the finished page. `demo.mjs` renders one drive per car. `build.sh` rebuilds the loops, effects and music.
