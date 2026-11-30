# S046 tasks

## Implementation

- [x] T001 [P] Implement executable-only Linux packing and verify its archive, binary and external evidence in qualification and publication. FR-001, FR-002
- [x] T002 [P] Implement automatic media-folder selection and scoped refresh, and cover preservation of the full-root cache, preferences and favorites. FR-003 through FR-005
- [x] T003 [P] Add hosted extracted startup coverage on both targets and compare the actual offline notice download. SC-001 through SC-004
- [x] T004 [P] Align the release candidate and documentation at v0.4.2 and preserve previous public snapshots. FR-006, FR-007
- [x] T005 Review implementation and verify scope and UTF-8/LF integrity.

## Delivery

GitHub records these gates.

- T006 Push the branch and open one official PR covering both issues.
- T007 Verify repository, site and portable qualification on the PR head and close findings within the two bot review rounds. Hand off to the owner for final review and merge.
- T008 After merge, qualify main, publish the authorized versioned release, verify public Linux and Windows artifacts, and close #140.
