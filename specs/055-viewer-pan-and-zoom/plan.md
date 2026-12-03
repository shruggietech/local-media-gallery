# S055 Implementation plan

## Summary

Use the existing scrollable media stage for image panning and ease
the rendered size between the existing wheel zoom steps. Keep the
viewer layout, keyboard behavior, and native video controls.

## Technical context

The portable app renders the viewer in its bundled web UI. The viewer
owns media eligibility and per-item zoom state. The stage supplies the
scrollable viewport and derives media size from its available space.
The existing package jobs exercise Edge on Windows and Chrome on
Ubuntu.

## Constitution check

This slice adds two input behaviors to the established viewer. It
reuses current media sizing and scroll bounds with no new dependencies
or saved settings. Preserve the existing brand styles and focus
behavior. Qualify on GitHub and leave merge with the owner. Record
the change in the unreleased changelog.

## Design decisions

1. Determine drag eligibility from actual overflow in the current
   stage. Native scroll offsets serve as the pan position and enforce
   bounds. Continue a primary-pointer drag outside the image using
   pointer capture. End the gesture on release, cancellation, or
   loss of capture, and reset the drag and scroll position on item
   change.
2. Interpolate the rendered layout size between existing zoom targets
   so the stage's visible and scrollable sizes track each other. Keep
   the existing step limits and media eligibility. The current item
   retains its media element during zoom, including while a loop plays.
3. Honor the reduced-motion setting by turning off the zoom transition.
   Keep initial fitting and item changes at their existing reset
   behavior. Reuse the stage's keyboard scrolling and dialog focus.

## Source and qualification

- Implement viewport input in `apps/portable/web/components/Viewer.tsx`
  and its presentation in `apps/portable/web/app/globals.css`.
- Extend the portable browser qualification to cover real scroll
  offsets and cursor states, both motion settings, loop playback,
  item reset, and interaction with the Details layout and controls.
- Run the existing Windows, Ubuntu, and website jobs in GitHub
  Qualification. Record exact-head evidence and bot review outcomes
  on the pull request.
