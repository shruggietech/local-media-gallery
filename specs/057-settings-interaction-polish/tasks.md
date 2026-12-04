# S057 tasks

## Settings modal (#174)

- [x] T001 [US1] Move the trigger to the gallery toolbar's far right in
  `apps/portable/web/components/Toolbar.tsx`.
- [x] T002 [US1] Compose the native modal, accessible X and red Quit
  action in `apps/portable/web/components/SettingsDialog.tsx` and connect
  `apps/portable/web/components/App.tsx` to its existing preferences
  and save-before-quit handler.
- [x] T003 [US1] Apply near-full inset geometry, independently scrolling
  content, persistent modal header and footer, and reduced-motion-aware
  entrance styles in `apps/portable/web/app/globals.css`.

## Compact readers (#172)

- [x] T004 [US2] Share compact relative monospace size for License
  notices and existing raw JSON in `apps/portable/web/app/globals.css`.
  Preserve current scroll, copy, download, and keyboard behavior.

## Interactive cursors (#175)

- [x] T005 [US3] Audit gallery, folder, Settings, Viewer, and Details
  and scope hand cursors to enabled actionable targets in
  `apps/portable/web/app/globals.css`. Retain text, disabled, resize,
  grab, and native control feedback.

## Verification and handoff

- [x] T006 [P] Extend packaged geometry, ordinary and reduced motion,
  focus, typography, and cursor checks in
  `apps/portable/verify-sidecars.mjs`.
- [x] T007 [P] Update the existing Quit selectors in
  `apps/portable/smoke.mjs`, `apps/portable/verify-media.mjs`,
  `apps/portable/verify-linux-launch.mjs`, and
  `apps/portable/verify-windows-launch.ps1`. Keep the original label
  for the pinned historical archive in `apps/portable/verify-windows-offline.mjs`.
  Preserve hosted launch, settings persistence, and actual shutdown checks.
- [x] T008 [P] Describe the approved changes in `CHANGELOG.md`.
- [ ] T009 Run repository and portable GitHub Qualification via
  `.github/workflows/portable-qualification.yml`, address findings
  within two review rounds, and record exact-head evidence on the PR
  before the owner handoff.

T001–T003 establish Settings. T004 and T005 follow the final controls
and share the portable stylesheet. Prepare T006–T008 concurrently
with implementation while preserving separate file ownership.
T009 follows all implementation and regression tasks.
