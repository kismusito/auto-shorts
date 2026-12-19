# Third-party credits

## Code or constants used
- **browser-use/video-use** — https://github.com/browser-use/video-use — MIT, "Copyright (c) 2026 Browser Use".
  Taken: the auto-grade anchors and bounds for gamma and contrast in `helpers/grade.py`, used by `exposure()` in
  `scripts/prepare.mjs`.

  <details><summary>MIT License</summary>

  MIT License

  Copyright (c) 2026 Browser Use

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

  </details>

## Ideas only (no code taken)
- **browser-use/video-use** — cuts on word boundaries, short audio fades at every cut, caption chunks that break on
  punctuation and pauses, music ducking under speech.
- **tstambulsky/vlog-editor-agent** (MIT) — cuts that follow what the narrator is saying.
- **hjjbh1314/videologkit** (MIT) — snapping a cut to the nearest anchor within a tolerance.
- **Fats403/remotion-captions-kit** (MIT) — caption pages that respect clauses and avoid orphan words.
- **renoise-ai/odd-vlog-editor** (MIT) — showing the agent where a vertical crop should sit.
- **idealo/imagededup** (Apache-2.0) — perceptual-hash threshold for near-duplicates.
