# S055 Tasks

## Image panning

- [x] T001 [US1] Add overflow-gated pointer dragging in
  `apps/portable/web/components/Viewer.tsx`, using the existing scroll
  position and ending capture on release, cancellation, and item change.
- [x] T002 [US1] Apply grab and grabbing states in
  `apps/portable/web/app/globals.css`. Preserve fitted-image pointers,
  dialog focus, and keyboard scrolling.

## Smooth zoom

- [x] T003 [US2] Ease rendered size between wheel zoom steps in
  `apps/portable/web/app/globals.css` and preserve input, playback, and
  per-item reset in `apps/portable/web/components/Viewer.tsx`. Apply
  reduced-motion changes immediately.

## Qualification

- [x] T004 [P] Extend the packaged browser regression in
  `apps/portable/verify-media.mjs` for panning, bounds, motion, and
  preserved viewer interactions. Reconcile existing zoom assertions
  in `apps/portable/smoke.mjs` with the animation when needed.
- [x] T005 [P] Describe the unreleased viewer changes in `CHANGELOG.md`.
- [ ] T006 Qualify the exact pull request head on GitHub in the Windows
  and Ubuntu package jobs and existing website check. Address findings
  within two bot review rounds, then hand off for the owner's merge.

T001–T003 share the viewer stage and run in order. T004 and T005 can
be prepared alongside implementation. T006 follows T001–T005.
