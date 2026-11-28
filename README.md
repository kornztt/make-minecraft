# kornztt/make-minecraft

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/kornztt/make-minecraft/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/kornztt/make-minecraft/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

**Skyflip Isles** is a first-person voxel sandbox on two islands that share one sky, hanging mouth to mouth. Every 45 seconds gravity turns over and every body on the isles — yours, the loose blocks, the crystal dust — falls the other way, so the ceiling you were digging into becomes the floor you walk on. Mine the turf, soil, stone, amber and gleam out of the lower island, build out over the drop, and gather six sky-crystals: three floating over the top face, three hanging from the underside of the upper island. Three lives, and the sky is very willing to take them.

## Twist

One rule of the genre is bent: **down is not a constant.** The two islands face each other, and the flip moves the floor to the other island. A good build is not a tower any more; it is something that still makes sense when the world turns over — a bridge becomes a roof, a pit becomes a chimney, and the crystals on the underside are only reachable if you keep building after the sky pulls you up.

## Controls

| input | action |
| --- | --- |
| `WASD` | move |
| mouse (or arrow keys) | look |
| `Space` | hop |
| left click | mine the block under the crosshair |
| right click | place the selected block against the face you aim at |
| `1`–`8`, mouse wheel | pick a block |
| `Esc` | pause (releases the mouse) |

## Run it

The game is plain static files: no build step, no network request, no image or sound file (every texture is painted on a canvas at load, every sound is synthesised with WebAudio).

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080> and click **Click to begin**. A desktop browser with WebGL2 is needed.

Hand it in (writes the game, the screenshots and `dossier.json` into `$MAKEFUN_OUTPUT_DIR`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

```
game/index.html        title, pause, fail and win screens, HUD, hotbar
game/src/main.js       the loop: screens, flip timer, mining and placing, crystals, lives
game/src/world.js      the two-island block grid, the merged mesh, the aim ray
game/src/player.js     first-person body, either-way gravity, block collision, camera roll
game/src/blocks.js     nine block kinds and their procedurally painted atlas
game/src/hud.js        crystals, lives, gravity countdown, toasts
game/src/input.js      keyboard, mouse, pointer lock
game/src/audio.js      synthesised mining, placing, collecting and flip sounds
game/vendor/three.min.js  vendored three.js (MIT)
main.ts                copies the game to the output dir and writes the dossier
```

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>
