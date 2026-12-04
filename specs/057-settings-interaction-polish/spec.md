# Feature specification for S057 Settings and interaction polish

**Status**: Planned
**Issues**: [#174](https://github.com/shruggietech/local-media-gallery/issues/174), [#172](https://github.com/shruggietech/local-media-gallery/issues/172), [#175](https://github.com/shruggietech/local-media-gallery/issues/175)

## User scenarios and testing

### User story 1 (P1) Open Settings and reach its actions (#174)

A gallery user opens Settings from the right of the main toolbar, works
through preferences in a near-full-window modal, and dismisses it or
quits the gallery from the expected locations.

1. Given a wide or narrow gallery window, when the user opens Settings,
   the separated right-aligned trigger opens a centered modal inset
   from the viewport. The middle content can scroll.
2. With ordinary motion enabled, when Settings opens, it briefly fades
   in and moves upward. With reduced motion enabled, it opens
   immediately without an entrance transition.
3. Given open Settings, the X at the top right dismisses the modal by
   pointer or keyboard. Escape also dismisses it, Tab stays within the
   modal, and closing restores focus to the Settings trigger.
4. Given pending preference saves and open Settings, activating the red
   footer button labeled exactly **Quit** waits for those saves, then
   shuts down the gallery through the existing quit flow.

### User story 2 (P2) Read dense text at a compact size (#172)

1. When a user expands License notices in Settings or a raw JSON
   section in Details, the reading text uses one smaller monospace
   size. Surrounding labels and interactive targets retain their
   normal size.
2. With light or dark theme, a narrow window, or 200% text size, notice
   and JSON contents remain accessible, selectable, and scrollable.
   The existing notice download returns the complete notice. Raw JSON
   retains its existing content and no-wrap horizontal scrolling.

### User story 3 (P2) See where a click can act (#175)

1. When a user hovers an enabled app-owned action or any child within
   its active hit target, the hand pointer communicates that the
   action is available.
2. When a user hovers disabled UI, static content, editable or
   selectable text, resize or drag controls, or a pannable image, the
   cursor remains appropriate to that state or interaction. Browser
   video controls retain their native behavior.

### Edge cases

- A short window and tall Settings content leave the X and bottom
  footer reachable with keyboard and pointer, including after notices
  expand. Opening Settings does not focus Quit.
- Empty and populated galleries retain access to Settings.
- Cursor changes do not enlarge the clickable area, alter shortcuts,
  remove focus indication, or make previously disabled controls live.
- Reading smaller text does not change source data, whitespace,
  precision, license export, or sidecar behavior.

## Requirements

### Functional requirements

- **FR-001** Place the separate Settings trigger at the far right of the
  main gallery toolbar on wide and narrow windows.
- **FR-002** Present a centered, near-full-window Settings modal with a
  small viewport margin and independently scrolling middle content.
- **FR-003** Use a brief upward fade with ordinary motion and immediate
  presentation with reduced motion.
- **FR-004** Provide one visible X in the top right with the accessible
  name **Close Settings**. Preserve initial focus, Tab containment,
  Escape dismissal, and focus return.
- **FR-005** Provide a governed red **Quit** button at the bottom of the
  modal outside the scrolling content. Preserve save-before-shutdown
  and the existing host and window shutdown behavior.
- **FR-006** Share a smaller relative monospace text size across License
  notices and all existing raw JSON readers, below the v0.4.5 JSON text
  size of 0.75 rem. Keep controls full-sized, text selectable, notices
  downloadable, long JSON lines unwrapped and horizontally scrollable,
  and both readers usable with 200% text enlargement.
- **FR-007** Audit app-owned actions across the gallery, folder dialogs,
  Settings, Viewer, and Details. Give enabled buttons, nested icon hit
  regions, action links, selection controls, toggles and labels,
  disclosure controls, and media actions a hand pointer where they act.
- **FR-008** Preserve click and keyboard semantics, and the existing
  disabled, text-editing and text-selection, drag, resize, and image
  grab cursors. Let the browser own its video controls.

## Success criteria

- **SC-001** At wide and compact viewports, the gallery toolbar exposes
  the right-aligned Settings action. The modal fits the viewport and
  the X and Quit stay reachable as settings content scrolls.
- **SC-002** Pointer and keyboard exercise Settings open and close,
  Escape and focus return, both motion preferences, and an actual
  save-and-quit through the packaged application.
- **SC-003** Measured notice and JSON font sizes match and are smaller
  than the released defaults. Both readers remain usable in light and
  dark mode, compact layouts, and at 200% text size. Existing exact
  text, notice export, and raw JSON scrolling protections still pass.
- **SC-004** Representative direct and nested hit targets across the
  gallery, folder dialog, Settings, Viewer, and Details show the
  expected pointer. Disabled controls, text, pannable images, and
  native video controls retain their interaction cues.

## Assumptions and scope

- The existing portable Windows and Linux targets and current hosted
  browser qualification remain the verification boundary.
- [#173](https://github.com/shruggietech/local-media-gallery/issues/173)
  separately owns JSON formatting, highlighting library changes, and
  nested folding. This slice changes the reader's type size and
  interaction styling.
- This slice ends at the review-ready pull request.

## Clarifications

- A near-full-window modal leaves a small outer margin and uses a
  persistent header and footer around the scrolling settings content.
- Compact typography applies to the presented reading text. It does not
  shrink focus targets or require a specific font size beyond the
  smaller and shared scale in FR-006.
- The hand cursor applies to enabled app-owned actions. Special text,
  pan, resize, disabled, and native control cues take precedence.
