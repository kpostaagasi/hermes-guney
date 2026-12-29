#!/usr/bin/env python3
"""Packs the scene, the drawing and the page into desktop/plugin.js.

The scene files are joined in the order palette, almanac, stars, shaders, life, core, with a small
worker boot after them. The drawing (build/art.png) and the place description (build/place.json)
are embedded, so the result is one self-contained ESM file. Python 3 standard library only.
"""
import argparse
import base64
import json
import pathlib
import re
import struct
import sys

VERSION = '1.0.0'
SCENE_PARTS = ('palette', 'almanac', 'stars', 'shaders', 'life', 'core')
ART_W, ART_H = 960, 1260 * 4      # the four seasons, one under the other: winter, spring, summer, autumn

BOOT = """
/* The worker's door: the page says what it wants and the scene answers. */
let scene = null
onmessage = event => {
  const message = event.data || {}
  if (message.type === 'init') {
    try {
      const [canvas, cfg] = message.args || []
      scene = createScene(canvas, cfg, note => postMessage(note))
      postMessage(scene ? { ready: 1 } : { error: 'no WebGL2 in the worker' })
    } catch (error) {
      postMessage({ error: String(error && error.message || error) })
    }
    return
  }
  if (scene && typeof scene[message.type] === 'function') scene[message.type](...(message.args || []))
}
postMessage('up')
"""

HEADER = """/* hermes-guney desktop plugin. Built by tools/build.py from src/page and src/scene. Do not edit by hand.
 *
 * MIT License. Copyright (c) 2026 Kamil Postaağası.
 * The page, the drift on the message box and the theme CSS follow Vinterdal (Copyright (c) 2026 Arts Bro, MIT).
 * Parts of the drift and the CSS follow hermes-snowdrift (Copyright (c) 2026 Adolanium, MIT).
 * The full notices are in LICENSE and NOTICE.md.
 */
"""


def die(message):
    print(message, file=sys.stderr)
    sys.exit(1)


def read(path):
    return path.read_text(encoding='utf-8').replace('\r\n', '\n').strip('\n')


def png_size(data):
    if len(data) < 24 or data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
        return None
    return struct.unpack('>II', data[16:24])


def main():
    here = pathlib.Path(__file__).resolve().parent
    repo = here.parent
    parser = argparse.ArgumentParser(description='Build desktop/plugin.js from the scene, the drawing and the page.')
    parser.add_argument('--scene-dir', type=pathlib.Path, default=None, help='folder to read the scene files from (default src/scene)')
    parser.add_argument('--build-dir', type=pathlib.Path, default=None, help='folder with art.png and place.json (default build)')
    parser.add_argument('--out', type=pathlib.Path, default=None, help='output file (default desktop/plugin.js)')
    args = parser.parse_args()

    scene_dirs = ([args.scene_dir] if args.scene_dir else []) + [repo / 'src' / 'scene']
    build_dir = args.build_dir or repo / 'build'
    out = args.out or repo / 'desktop' / 'plugin.js'

    texts = {}
    missing = []
    for name in SCENE_PARTS:
        found = next((d / (name + '.js') for d in scene_dirs if (d / (name + '.js')).is_file()), None)
        if found is None:
            missing.append(name + '.js')
        else:
            texts[name] = read(found)

    art_path = build_dir / 'art.png'
    place_path = build_dir / 'place.json'
    if not art_path.is_file():
        missing.append(str(art_path))
    if not place_path.is_file():
        missing.append(str(place_path))
    if missing:
        die('missing: ' + ', '.join(missing))

    art = art_path.read_bytes()
    size = png_size(art)
    if size != (ART_W, ART_H):
        die('%s must be a %dx%d PNG (found %s)' % (art_path, ART_W, ART_H, size if size else 'not a PNG'))

    try:
        place = json.loads(place_path.read_text(encoding='utf-8'))
    except ValueError as error:
        die('%s is not valid JSON: %s' % (place_path, error))
    if not isinstance(place, dict):
        die('%s must hold a JSON object' % place_path)

    worker = '\n\n'.join(texts[name] for name in SCENE_PARTS) + '\n' + BOOT
    page = read(repo / 'src' / 'page' / 'plugin.src.js')
    stage = read(repo / 'src' / 'page' / 'stage.js')

    def fill(text, **values):
        return re.sub(r'@@(\w+)@@', lambda m: values[m.group(1)], text)

    body = fill(
        page,
        VERSION=VERSION,
        STAGE=stage,
        WORKER=json.dumps(worker, ensure_ascii=False),
        ART=base64.b64encode(art).decode('ascii'),
        PLACE=json.dumps(place, separators=(',', ':'), ensure_ascii=False),
    )
    if '@@' in body:
        die('unfilled placeholder in src/page/plugin.src.js')

    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(HEADER + body + '\n', encoding='utf-8', newline='\n')
    total = out.stat().st_size
    print('%s  %d bytes  %d KB' % (out, total, round(total / 1024)))


if __name__ == '__main__':
    main()
