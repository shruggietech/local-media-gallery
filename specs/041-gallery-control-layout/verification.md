# S041 verification

## Package and checks

Windows x64 archive from `3a7140630298f34a7f1e594286801164fbf9e113`.

- Archive SHA-256 `be82687bf5966be0cce3e3fc78379ee35639c5fd83ec727f21db02f7bc70493b`
- Executable SHA-256 `ef1d4b1447f1e25a39f19befd8af7827d1cd6d5d0f74a670dbacee13b31d6fc1`

Repository, documentation, portable TypeScript, pinned brand lint, Go and
extracted Windows archive smoke checks passed. The repository suite ran
399 passing tests with three platform skips. The smoke exercised keyboard
focus, actual image pixels, MP4 seeking, folder selection, refresh, source
file integrity, Quit and reopen.

## Rendered comparison

The offscreen audit compared S040 at `5b3db3e7078e` and S041 at
`3a7140630298` using the exact extracted executables and Chromium
`156.0.8078.4`. It visited 77 states across seven viewport, theme,
and text profiles. The final inventory includes 1,144 control observations
and 864 button observations. Individual observations are retained in
`.local/portable/ui-audit/s040-before` and `.local/portable/ui-audit/s041-final`.

| Control or region | Before (CSS px) | After (CSS px) |
| --- | --- | --- |
| Refresh and Details | 52 × 50 | 44 × 44 |
| Previous and Next | 44 × 64 | 44 × 44 |
| Folder disclosure | 18 × 22 | 44 × 44 |
| Card favorite | 28 × 28 | 44 × 44 |
| Quit | 334 × 47 | 173 × 44 |
| Checkbox glyph | 44 × 44 | 16 × 16 inside a 44px-high label |
| Header at 1360px | 144 high | 131 high |
| Header at 390px | 345 high | 227 high |
| Header at 320px | 382 high | 275 high |

The measured authored activation targets met the pinned 44 × 44 CSS pixel
minimum. The checkbox label was measured as its effective pointer target.
The gallery reflowed without horizontal overflow, including at 320 CSS
pixels. The open folder list no longer covers the gallery. At 320px, a
tall card can extend below the viewport and remains reachable by scrolling.
Light-theme selected folder text measured approximately 16.2:1 against
the selection fill, compared with 4.4:1 in S040.

The audit exercised folder and viewer Tab cycles, Escape focus return,
skip-link visibility and the modified search shortcut. Videos decoded and
sought across all seven profiles. Eighteen WCAG-tagged axe scans returned
zero findings. This is offscreen browser evidence. Native window chrome,
manual screen-reader interaction and a formal app-wide conformance review
remain outside the evidence.

The audit used the [WCAG 2.2 target-size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
and [reflow criterion](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
alongside the repository's stricter pinned target minimum.
