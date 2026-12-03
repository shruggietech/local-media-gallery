# Feature Specification for S055 Viewer pan and smooth zoom

**Branch** `codex/s055-viewer-pan-and-zoom`

**Created** 2026-12-03

## User scenarios and testing

### User story 1 (P1) Explore a zoomed image by dragging

When a still or animated image extends beyond the viewport after
zooming in, the user can grab it and drag it to see more. Holding the
primary pointer button activates the drag and changes the cursor to a
grabbing hand. The image stops at its bounds.

**Independent check.** With Details open in a narrow window, zoom an
image until it overflows, then drag in each scrollable direction.
Check the cursor before, during, and after dragging. Drag to the edges,
release outside the image, and check that the viewer controls still
work. Repeat with an animated image and an image that fits.

### User story 2 (P1) Change magnification smoothly

The user can wheel zoom images and supported loop videos in and out
without jumps. Reversing the wheel during a transition responds to the
new direction. A user with reduced motion sees immediate zoom changes.

**Independent check.** Wheel in and out on an image and a loop video.
Check that the rendered size progresses between settled sizes with
ordinary motion, returns to the existing range, and changes immediately
with reduced motion enabled. Confirm the loop continues playing and
moving to another item resets the zoom.

### Edge cases

- Dragging starts over an overflowing image. A fitted image, native
  video controls, and viewer buttons keep their usual pointer behavior.
- Canceling a drag or changing the item ends the gesture. Fitting the
  image again removes the grab cursor.
- Opening Details changes the space available to the media. Pan bounds
  follow the current viewport and keyboard scrolling remains available.

## Functional requirements

- **FR-001** Show a grab cursor over zoomed still and animated images
  when the image overflows. A primary-button drag shows a grabbing
  cursor and moves the image in the direction of the pointer, bounded
  by the scrollable image area.
- **FR-002** End dragging on release, cancellation, or item change.
  Restore the cursor for the current overflow state. Keep media
  navigation, keyboard scrolling and focus, and the existing viewer
  controls available.
- **FR-003** Ease wheel zoom in both directions for images and supported
  loop videos. Rapid reversal takes effect from the current visible
  size. Preserve aspect ratio, zoom limits, per-item reset, and
  uninterrupted loop playback.
- **FR-004** Update zoom without easing when reduced motion is enabled.
  Preserve ordinary video playback and control behavior.

## Success criteria

- **SC-001** Packaged browser checks demonstrate bounded primary-button
  panning for still and animated images, cursor recovery, and the fitted
  image and narrow Details-open cases.
- **SC-002** Packaged browser checks demonstrate eased zoom, quick
  reversal, immediate reduced-motion updates, and preserved playback,
  zoom bounds, and item reset.
- **SC-003** Qualify on GitHub on Windows and Ubuntu with the packaged
  browser regression. Hand off the pull request for the owner's merge
  after green checks and up to two bot review rounds.

## Scope

The approved work covers
[#163](https://github.com/shruggietech/local-media-gallery/issues/163)
and [#164](https://github.com/shruggietech/local-media-gallery/issues/164).
The existing wheel direction, supported media, and gallery controls
define the baseline. Ordinary video zoom and new input gestures are
outside this slice.
