# S062 tasks

## Setup

- [x] T001 Record the approved requirements and technical plan in this slice.

## Story 1 — Versioned search access

- [x] T002 [P] [US1] Add one documentation search interface with desktop and
  mobile entry, active-version scope, keyboard focus and live statuses in
  `apps/site/src/components/docs-controls.tsx` and the docs layout.
- [x] T003 [P] [US1] Exercise direct opening, scope, dismissal and search
  states in `scripts/test-release-site.mjs`.

## Story 2 — Relevant results

- [x] T004 [P] [US2] Extend generation and ranking in `scripts/site-content.mjs`
  and `apps/site/src/lib/navigation.mjs`. Cover priority and scope in
  `tests/site.test.mjs`.
- [x] T005 [US2] Render excerpts and exercise representative queries and
  reference links in `scripts/test-release-site.mjs`.
- [x] T006 Record the visible change in `CHANGELOG.md`.

## Qualification

- [ ] T007 Verify both exports on GitHub and record the two-round review
  outcome in the PR handoff.
