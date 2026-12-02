# Feature Specification for S054 Viewer controls and layout

**Branch** `codex/s054-viewer-controls`

**Created** 2026-12-02

## User scenarios and testing

### User Story 1 — Find viewer actions in the header (P1)

When viewing an image or video, the user can find Favorite, Details, and
Close together at the right of the header opposite the active filename.
A long filename can use the space available while the actions stay usable.

**Independent check.** Open an item with a long filename in a narrow
window. Toggle Favorite and Details, close the viewer with Escape, and
confirm focus returns to the gallery item. Check the header on both an
image and a video.

### User Story 2 — Navigate the gallery and control videos (P1)

When viewing any item, the user finds Previous, the current item and
total, and Next centered below the media. Opening Details keeps the group
aligned with the media column. Videos have familiar playback controls
with two nearby ten-second seek buttons.

**Independent check.** Open Details, navigate between an image and video,
and check alignment with the media area. Play and seek the video and
verify the ten-second controls change playback time while gallery
navigation changes the item. Check wide and narrow windows.

### Edge cases

- Image viewing has gallery navigation only. Video seek buttons follow
  the existing disabled state when seeking is unavailable.
- A one-item gallery and either end of the list retain unavailable
  Previous or Next states as appropriate.
- Existing video keyboard controls keep priority when the video element
  has focus. Tab and Shift+Tab stay within the viewer even when a
  native Details disclosure summary is the last focusable control.
  Gallery shortcuts and focus return stay available.

## Functional requirements

- **FR-001** Place Favorite, Details, and Close together in the viewer
  header, to the right of the active filename. When the filename exceeds
  its available space, truncate its visible text while preserving the
  full text for assistive technologies.
- **FR-002** Preserve Favorite and Details actions, Escape, and focus
  return. Keep keyboard focus inside the open viewer, including when
  Details has a collapsed disclosure. Support pointer and keyboard
  input on images and videos.
- **FR-003** Center the Previous, position/total, and Next group on
  the media column at wide and narrow widths with Details either open or
  closed.
- **FR-004** Keep familiar video play/pause, scrubber, time, and audio
  controls where available. Align the existing 10-second seek buttons
  with playback, in a separate group from gallery navigation. Preserve
  seeking bounds and video keyboard input.

## Success criteria

- **SC-001** Packaged browser checks verify header placement, long-name
  truncation, action usability, and keyboard focus behavior with a native
  Details disclosure summary.
- **SC-002** Packaged browser checks verify media-column alignment with
  Details open and closed, wide and narrow layouts, video controls and
  seeking, and independent gallery navigation.
- **SC-003** Complete qualification on GitHub for Windows and Ubuntu,
  using the packaged browser regression on both. Hand off after green
  checks and at most two bot review rounds for the owner's squash merge.

## Scope

The approved work covers [#165](https://github.com/shruggietech/local-media-gallery/issues/165)
and [#166](https://github.com/shruggietech/local-media-gallery/issues/166).
Drag-to-pan and smooth zoom are separate. Preserve existing media
sizing, playback policies, and sidecar behavior.
