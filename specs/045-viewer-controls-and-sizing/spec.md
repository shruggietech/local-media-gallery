# Feature Specification: Viewer controls and sizing

- **Feature branch**: `codex/s045-viewer-controls-and-sizing`
- **Created**: 2026-11-30
- **Status**: Approved scope
- **Input**: S045 covers GitHub issues #141, #142, #143, #145, and #147, plus the owner's short-video repeat setting.

## User scenarios and testing

### Story 1 (P1) · Operate the viewer from the bottom bar

A gallery user opens an image or video and finds consistently grouped navigation and actions below the media. A keyboard user can reach every available action, dismiss the viewer with Escape, and return to the opening control.

**Independent test**: Open an item at desktop and compact widths, open Details, and verify the footer remains visible, focusable, and outside the media and Details bounds.

### Story 2 (P1) · Set predictable default view and image size

A new gallery starts in Tiled with automatic columns. Viewer images fill the available area proportionally. Turning off Stretch to fill shows small images at native size and still fits oversized images. Reopening a gallery restores its saved view and image sizing choice.

**Independent test**: With a fresh profile, open a small image and an oversized image, turn off Stretch to fill, and reopen the app after saving Grid. Repeat with Details open and resize the window.

### Story 3 (P1) · Seek within the current video

A viewer can jump ten seconds back or forward within a seekable video, while previous and next item navigation remain available. A jump preserves paused or playing state subject to normal end-of-media behavior.

**Independent test**: Pause a clip longer than twenty seconds, click both jump controls, test both time bounds, and use Next to open a distinct item.

Videos shorter than one minute replay automatically at the end. The viewer can turn off **Repeat videos under 60 seconds** in Settings and retain that choice on reopening.

### Story 4 (P1) · Inspect images and loop media with the wheel

A user can zoom in and out over the viewer stage on a still image, an animated image, or a video from a directory named `_loops`. The zoom starts at the configured presentation size and resets on item change.

**Independent test**: Use the wheel on each eligible type, navigate away and back, then verify wheel input over Details retains its usual behavior.

## Requirements

- **FR-001**: Put the viewer navigation and actions below the media, keep native video controls usable, and preserve accessible names, visible focus, logical tab order, and focus restoration. The footer remains reachable at compact widths with Details open.
- **FR-002**: Persist Stretch to fill per gallery and enable it by default. Fit images without distortion, including when Details changes the area. With the option off, cap the fitted scale at native size. Preserve Grid card fit settings and normal video sizing.
- **FR-003**: Present accessible Back 10 seconds and Forward 10 seconds actions for video. Keep them disabled until a finite positive duration and seekable range are available. Clamp jumps to the video bounds, preserve playback state, and keep item navigation independent.
- **FR-004**: Wheel up zooms in and wheel down zooms out for images and videos in an exact `_loops` directory. Include a gallery whose root itself is `_loops`. Bound zoom and keep the footer and Details unscaled and usable. Ordinary videos retain normal wheel handling. Reset to baseline on item or gallery change.
- **FR-005**: Default a fresh gallery to Tiled and automatic columns. Honor all valid saved views and an explicit false Stretch to fill preference, including older settings records with no stretch preference.
- **FR-006**: Preserve the current loopback session, selected gallery, media authorization, browser launcher and portable archive contracts.
- **FR-007**: Default **Repeat videos under 60 seconds** to on and persist the choice per gallery. Repeat videos with a known positive duration below 60 seconds regardless of folder. Videos at or above 60 seconds, and videos with unknown duration, keep normal end-of-playback behavior.

## Success criteria

- **SC-001**: Two window sizes demonstrate footer placement and keyboard operation with Details and the media visible.
- **SC-002**: A fresh gallery opens in Tiled, a saved Grid gallery reopens in Grid, and Stretch to fill survives reopening both on and off. Small and oversized images fit the stage with and without enlargement.
- **SC-003**: Both ten-second actions and both bounds work on the same paused clip. Item navigation continues to open a distinct item.
- **SC-004**: Wheel zoom works on a still, an animated image, and a loop video. Switching items restores baseline size. An ordinary video retains its normal size under the same wheel input.
- **SC-005**: A short video restarts after reaching its end. A video of exactly 60 seconds stops at the end. With repeat unchecked, short videos stop at the end and the unchecked choice survives reopening.

## Clarifications and boundaries

- Stretch to fill means proportionate enlargement to the stage bounds. Manual zoom can magnify beyond the initial fit, with overflow contained in the stage.
- For wheel zoom, a video uses the existing directory convention for loop identity. Repeat uses the video's duration and the saved setting across all gallery folders.
- Treat a stored view as a saved choice. Prior settings have no record of whether Grid was explicitly selected.
- The five issues share one PR. Linux archive changes, preferred startup scanning, animation settings, MakeIndex fields, and the legacy Windows investigation remain separate.
