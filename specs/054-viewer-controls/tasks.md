# S054 Tasks

## Header actions

- [x] T001 [US1] Move the existing actions to the header in
  `apps/portable/web/components/Viewer.tsx` and give the filename a
  shrinking area in `apps/portable/web/app/globals.css`.
- [x] T002 [US1] Preserve keyboard containment and focus return with a
  native Details summary in `apps/portable/web/lib/dialog.ts`.

## Media and playback controls

- [x] T003 [US2] Place navigation and video seeks with the media column
  in `apps/portable/web/components/Viewer.tsx` and center their groups
  in `apps/portable/web/app/globals.css`. Preserve native video controls,
  item boundaries, and the existing 10-second seek behavior.

## Qualification

- [x] T004 [P] Extend the packaged browser regression for placement,
  accessibility, playback, and navigation in `apps/portable/smoke.mjs`,
  `apps/portable/verify-media.mjs`, and `apps/portable/verify-sidecars.mjs`.
- [x] T005 Record the change in `CHANGELOG.md`.
- [ ] T006 Qualify the PR head on GitHub using the Windows and Ubuntu
  portable browser jobs in `.github/workflows/portable-qualification.yml`
  and the repository's existing site check. Handle at most two bot
  review rounds and hand off for the owner's final review and merge.

T001 and T003 share the viewer layout. T002 preserves keyboard
behavior in the new control order. T004 may be prepared in parallel.
T006 follows T001–T005.
