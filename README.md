# RAIL RUSH

An arcade driving game on four maps: across freight trains in the Alps, through Tokyo at night, over a snowbound pass and down a desert highway. It runs in the browser.

**[▶ Play it here](https://sabangiri7.github.io/rail-rush/)**

![An orange supercar jumps off the broken bridge in front of a fireball](docs/cover.jpg)

## Features

- Four maps, each with its own route, weather, hazards and sounds: Rail Rush, Neon Tokyo, Alpine Pass and Desert Highway
- Eleven cars, each with its own handling, sound and paint colours
- Engine sound calculated live, cylinder by cylinder, with a sound lab (F8) to hear every layer
- Exhaust pops, bangs and short flames from the tailpipes of the combustion cars, each car with its own settings
- Race against four rivals at four difficulty levels, or time attack against your own ghost
- Two or three kinds of light and weather per map
- Rewind, drift and stunt scoring, records and experience levels
- Photo mode that saves 4K-wide pictures
- Graphics quality and resolution settings, with an automatic mode for laptops
- English and Ukrainian

| Menu | Race |
| --- | --- |
| ![Main menu](docs/menu.jpg) | ![Racing on the wagon decks](docs/race.jpg) |

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate | W or ↑ |
| Brake / reverse | S or ↓ |
| Steer | A, D or ←, → |
| Handbrake | Space |
| Rewind (hold) | R |
| Gear down / up | Q / E |
| Change camera | C |
| Look back | X |
| Return to the road | Backspace |
| Pause | Esc |
| Photo mode | P |
| Hide the display | H |
| Full screen | F |
| Mute | M |

Standard gamepads are supported too; see **Controls** in the game.

## Requirements

A computer with a keyboard or gamepad and a recent browser with WebGL 2. The game has been tested in Chromium. There are no touch controls.

If it stutters, lower **Settings → Graphics → Resolution** or **Graphics quality**.

**To play offline:** download [`Rail-Rush.html`](https://sabangiri7.github.io/rail-rush/Rail-Rush.html) (right-click, **Save link as**) and open it. It holds the whole game in one file.

## Building from source

Needs [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
```

```bash
npm run build
```

This writes `dist/Rail-Rush.html`. To update the published game, run `npm run publish-page`, then commit the result. It writes the website (`index.html` and `game.js`, which load `assets/` in stages: your car, the menu music and the effects first; another car when you choose it; the rivals and the race music when you set up a race) and the offline file `Rail-Rush.html`.

| Folder | Contents |
| --- | --- |
| `src/` | Game code |
| `assets/` | Converted cars, map pictures, music and sounds |
| `tools/audio/README.md` | How the vehicle audio works |
| `tools/` | Tests, car conversion and sound generation |
| `docs/DESIGN.md` | How the parts fit together |

The original car files are not included; five of them are available from [vinish.dev](https://vinish.dev/free-3d-models/).

## Credits

Five of the car models are by [vinish.dev](https://vinish.dev/free-3d-models/), used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and modified for the game. The 3D graphics use [three.js](https://threejs.org/).

Full credits and licences: [CREDITS.md](CREDITS.md)
