# S045 tasks

## Implementation

- [x] T001 [P] Extend the existing gallery config and Settings UI. Persist Stretch to fill, default Tiled, and prove compatibility with saved preferences. FR-002, FR-005
- [x] T002 [P] Build the responsive viewer footer, bounded stage, and independent Details area with governed controls and tokens. FR-001, FR-002
- [x] T003 [P] Prepare hosted acceptance tests and synthetic images/video in the existing portable smoke harness. SC-001 through SC-004
- [x] T004 Wire the stage, footer, and video element together. Preserve dialog focus. Implement proportionate sizing, bounded item zoom, and the two seek actions. FR-001 through FR-004
- [x] T005 Add the unreleased changelog entry and check the diff for whitespace and scope. FR-006
- [x] T009 Add default-on short-video repeat and its saved opt-out. Cover real end-of-playback, the 60-second boundary, and settings persistence in hosted smoke. FR-007, SC-005

## Verification and delivery

GitHub is the record for these delivery gates.

- T006 Push the authorized feature branch and open one official PR with closing references to all five issues.
- T007 Verify repository and site checks, Ubuntu extracted gallery and desktop, and Windows package extraction at the PR revision. SC-001 through SC-005, FR-006
- T008 Address the external reviews within the two-round cap, verify the latest GitHub checks and threads, and hand the PR to the owner.
