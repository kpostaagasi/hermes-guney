# Güney

A living pixel-art theme for [Hermes Desktop](https://hermes-agent.nousresearch.com/): Boğaziçi University's South Campus behind your chat, at your own hour, through the four seasons.

![Güney at night: the South Campus, the bridge, lit windows and a cat on a bench](media/guney-night.gif)

The scene is drawn cell by cell and lit by the real clock of Istanbul. The sun, the moon and the stars are calculated for the campus's coordinates; the rest is a quiet day in Ortaköy, some of it shaped by what Hermes is doing.

## What the picture tells

| In the picture | What it means |
|---|---|
| Lit rooms in Hamlin Hall | The subagents running right now. One room for each. |
| Albert Long Hall under the clock | Hermes is working on a reply. |
| The clock on the tower | The actual time in Istanbul. |
| Cars on the Fatih Sultan Mehmet Bridge | CPU load of the machine running Hermes (the VPS, if you use a remote gateway). |
| The tea glass on the bench | Your Claude 5-hour quota: how much is left in the glass. |
| The tabby cat on the bench | Gets up and looks at you while an approval or a question is waiting for an answer. |
| Footprints on the path | A message has just left your side. |
| The ferry, the walkers, the weather | Time passing. Wind, cloud and snow follow a small local cycle, not a network call. |
| Christmas tree and fireworks, 31 December to 10 January | New Year in the middle of the square. |
| Wisteria on the porch, Judas trees, daisies, leaf piles, snow | The month of the year. |

Nothing in the scene is a button. The middle of the picture stays quiet because your greeting and your message box live there. After a few quiet minutes with no other window in front, the scene rests, and wakes when something happens.

## Four seasons

The calendar picks the drawing: **spring** March–May, **summer** June–August, **autumn** September–November, **winter** December–February. At midnight on the first day of a month the scene changes by itself.

[Watch the four seasons, 21 seconds of the bare scene (MP4)](media/four-seasons.mp4).

![The four seasons on the South Campus](media/seasons.png)

- **Spring**: pink judas trees and white blossom, wisteria over the porch of Hamlin Hall, drifts of tulips and cream flowers in the grass, petals under the trees.
- **Summer**: sailing boats on the strait, two café parasols on the half circle in front of Albert Long, white flowers and deep green.
- **Autumn**: gold and rust on the hillside, leaf drifts under the trees and across the paths, an olive lawn, warmer light, and two students sharing the bench — a dark-haired young man and a girl with a cloud of black curls — with the cat asleep on a checked blanket beside them.
- **Winter**: the original snow scene. Snow falls, settles on the message box, leaves footprints, and the snowman stands on the lawn.

## Install

Requires Hermes Desktop with the plugin SDK (tested with Hermes Desktop 1.1.2). Nothing else is needed: the drawing, the scene and the page styles are packed into one file.

```bash
git clone https://github.com/kpostaagasi/hermes-guney.git
mkdir -p ~/.hermes/desktop-plugins/guney
cp hermes-guney/desktop/plugin.js ~/.hermes/desktop-plugins/guney/plugin.js
```

Then in Hermes: **Settings → Appearance → Theme → Güney**. If it is not in the list yet, run **Reload desktop plugins** from the command palette first. The theme's id is `guney`, so it can live side by side with Vinterdal or another scene theme.

On a named profile, the folder is `~/.hermes/profiles/<profile>/desktop-plugins/guney/`.

To update: replace `plugin.js` and reload the plugins again. To remove: delete the folder and switch back to another theme in Settings.

## Build from source

Python 3.11+ with NumPy, Pillow and SciPy draws the campus; the packer and the tests use only the standard library (and Node 20+, plus Chrome for the tests and screenshots).

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python src/draw/scene.py     # draws all four seasons -> build/art.png, build/place.json
python3 -I tools/build.py              # packs everything -> desktop/plugin.js
node tools/signals.mjs                 # 50 checks on a stand-in host, in headless Chrome
```

`src/draw/` is the picture: the ground and paths of the square, the halls, the strait, and the plants and trees in three layers of tone. `src/scene/` is the WebGL 2 scene: palette by the hour, almanac, stars, shaders, the small lives (cat, tea, ferry, bridge, snow), and the engine. `src/page/` is the plugin: stage, theme CSS, signal collection. `tools/shot.mjs` and `tools/record.mjs` render screenshots and films of the bare scene or the stand-in window.

Headless Chrome needs `DISPLAY` unset to get software WebGL 2; `tools/shot.mjs` and `tools/record.mjs` already clear it.

## Credits and licence

MIT licensed, see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).

- The page, the stage, the snow drift on the message box and the plugin structure follow [hermes-vinterdal](https://github.com/realartsbro/hermes-vinterdal) by Arts Bro (MIT) and parts follow [hermes-snowdrift](https://github.com/Adolanium/hermes-snowdrift) by Adolanium (MIT). The scene, the drawing, the shaders and the engine were written for this theme.
- The paths, lawns and footprints of the square follow © OpenStreetMap contributors (ODbL 1.0).
- Star positions follow the Yale Bright Star Catalogue (public domain, mirror at tdc-www.harvard.edu).
- Building facts from Boğaziçi University's own pages; no photos, logos or other campus assets are shipped, and every pixel of the scene is drawn in code.

**Unofficial.** This is a personal fan project. It is not affiliated with, endorsed by, or connected to Boğaziçi University.
