# S058 tasks

## Setup

- [x] T001 Specify and analyze issue #173 in `specs/058-sidecar-viewer-modal/`.

## User stories 1 and 3

- [x] T002 [P] [US1] [US3] Carry source, selected file identity, and Meta
  projection in `apps/portable/sidecars.go` and update adjacent-file fixtures.
- [x] T003 [US1] [US3] Add the Details launch section and dedicated dialog
  under `apps/portable/web/components/` with shared modal geometry.

## User story 2

- [x] T004 [P] [US2] Implement compact offline JSON highlighting, lossless
  formatting, nested folding, and the fallback renderer.
- [x] T005 [US2] Connect native clipboard actions and in-dialog feedback to
  the selected sidecar.

## Qualification and handoff

- [x] T006 [US1] [US2] [US3] Extend `apps/portable/verify-sidecars.mjs` for
  packaged browser acceptance on both target platforms.
- [x] T007 Update `CHANGELOG.md` and prepare the implementation PR.
- [ ] T008 Publish the PR, verify hosted checks, disposition reviews, and hand off for merge. Record the evidence in the PR.
