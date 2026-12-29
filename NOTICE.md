# Notices

hermes-guney is MIT licensed (see LICENSE). Parts of it follow two upstream projects, both MIT licensed. Their notices are reproduced in full below.

## Vinterdal

hermes-vinterdal (https://github.com/realartsbro/hermes-vinterdal), theme by Arts Bro:

```
MIT License

Copyright (c) 2026 Arts Bro

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Files that contain code from Vinterdal:

- `src/page/stage.js`: the page stage, the rest rules, the snow moods and the drift on the message box are a port of Vinterdal's `src/stage.js`.
- `src/page/plugin.src.js`: the plugin layout, the theme entry, the signal collection and the structure of the theme CSS follow Vinterdal's `src/plugin.src.js`.
- `src/scene/palette.js`, `src/scene/almanac.js`, `src/scene/stars.js`, `src/scene/shaders.js`, `src/scene/core.js`: the scene follows Vinterdal's scene files.
- `tools/build.py`: the packing into one `desktop/plugin.js` follows Vinterdal's `src/build.py`.

## hermes-snowdrift

The drift on the message box and parts of the CSS follow hermes-snowdrift (https://github.com/Adolanium/hermes-snowdrift), which carries this notice:

```
MIT License

Copyright (c) 2026 Adolanium

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Files that contain code from hermes-snowdrift:

- `src/page/stage.js`: the snow drift on the message box (mounds, settling, powder, brushing, waves, the snowball, shedding and the drift shaders) follows hermes-snowdrift.
- `src/page/plugin.src.js`: parts of the CSS (cleared surfaces, the veil, the composer fill and the busy glow) follow hermes-snowdrift.
