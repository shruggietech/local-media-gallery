# S049 Viewer and thumbnail animation

- **Branch**: `codex/s049-viewer-and-thumbnail-animation`
- **Date**: 2026-11-30
- **Issues**: [#154](https://github.com/shruggietech/local-media-gallery/issues/154), [#153](https://github.com/shruggietech/local-media-gallery/issues/153), [#156](https://github.com/shruggietech/local-media-gallery/issues/156)

## User stories

1. As a viewer user, I can disable thumbnail animation and still play the original animated image when I open it.
2. As a gallery user, I can see every animated thumbnail that is at least half visible in automatic mode.
3. As a gallery user, I can choose to animate thumbnails only while I hover over them.

## Requirements

- **FR-001** Open the original animated image in the dedicated viewer regardless
  of gallery preferences. Thumbnail Off shows the first frame and keeps its
  saved value when opening or closing the viewer and after restart.
- **FR-002** In automatic mode, animate every eligible thumbnail with at least
  50% of its thumbnail area within the gallery viewport. Return it to the
  first frame below 50%. The rule applies across file sizes and Grid, Tiled,
  and List, including items mounted outside the visible area. Eligibility
  depends on viewport area with no fixed live animation count.
- **FR-003** In hover mode, a thumbnail plays while the mouse is over the card
  or row and the same visibility rule is satisfied. It returns to the first
  frame when the mouse leaves or visibility drops below half.
- **FR-004** Save the hover choice per gallery. Older saved On and Off values
  still work and automatic motion remains the default. Keep still images and
  videos on their existing rendering and playback paths.
- **FR-005** Preserve bounded first-frame decoding and cache use. Keep live
  source ownership local to each eligible thumbnail. Cover true rendered
  frames and the preferences on the extracted Windows and Ubuntu packages.

## Scope

S049 starts with the P0 viewer fix. The visibility rule and hover preference
follow in that order. Settings placement, ExifTool formatting, and the
legacy Windows offline report remain separate backlog work.
