# Vehicle audio

All engine sound is synthesised. There are no recordings of real cars in this project.

## How it works

`src/game.js` sends one state per frame (revs, throttle, brake, gear, speed, slip, camera, surroundings) to `AudioManager.update()`.

| Module in `src/audio/` | Job |
| --- | --- |
| `AudioManager.js` | Loading, volume buses, scenes, tunnel and valley reverb, rivals |
| `VehicleAudioProfiles.js` | **Every car-specific setting**, one profile per car |
| `EngineAudio.js` | Starter, flywheel, clutch, shifts, rev-matching, load; mixes the five layers |
| `EngineSynth.js` | Runs the live model in one AudioWorklet node per engine |
| `CombustionDsp.js`, `ElectricDsp.js` | Cylinder-by-cylinder engine, electric motors |
| `ExhaustAudio.js`, `IntakeAudio.js`, `InductionAudio.js`, `TransmissionAudio.js` | The other layers of the model |
| `EngineSamples.js` | Pre-rendered loops: rivals, and browsers without AudioWorklet |
| `AudioEffects.js`, `SpatialAudio.js`, `MusicPlayer.js` | Effects, distance and Doppler, music |
| `AudioLab.js`, `TestCases.js` | Sound lab (F8 in the game) and its test conditions |

The DSP modules are sent to the worklet as text, so they may only use their arguments.

## Add or change a car

1. Edit or copy a profile in `VehicleAudioProfiles.js`. Set `boost` for a turbo or supercharger; see `reference_turbo4`.
2. Run `node tools/audio/calibrate.mjs`. It measures each layer and rewrites `EngineCalibration.js`.
3. Check it: `node tools/audio/bench.mjs OUT`, then `python3 tools/audio/bench_report.py OUT`.
4. Listen in the sound lab.

`node tools/test_audio.cjs /absolute/path/Rail-Rush.html` tests the finished page. `demo.mjs` renders one drive per car. `build.sh` rebuilds the loops, effects and music.
