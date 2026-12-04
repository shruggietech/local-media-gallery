# S063 Changelog and schema navigation

**Branch** `codex/s063-changelog-and-schema-navigation`

**Created** 2026-12-04

**Issue** [#187](https://github.com/shruggietech/local-media-gallery/issues/187)

## Story 1 — Go to the right changelog release

Readers can jump from the top of the changelog to the latest release or use
a compact version outline to reach an older release. Both paths work with
keyboard navigation on desktop and mobile.

- **FR-001** Provide a latest-release jump and an ordered outline derived
  from the changelog's existing release headings.
- **FR-002** Honor the published release when represented in the changelog.
  In a no-release export use the latest recorded version. Preserve all
  existing heading destinations and raw changelog access.

## Story 2 — Inspect a schema definition

Readers see the keys and groups at the top of the application and
release-record schemas. Nested details open on demand. A bookmarked
definition or a link inside the schema reveals the target even when its
ancestors begin closed.

- **FR-003** Show the top-level structure and give nested disclosures names
  that identify their member or array position.
- **FR-004** Start nested details closed and support keyboard activation.
  Reveal and present the target of initial and same-page definition links.
- **FR-005** Preserve canonical versioned routes, existing pointer fragments,
  schema values, and direct access to the exact raw JSON.

## Clarifications

- The outline lists authored version headings. The latest jump never points
  at Unreleased. The no-release export continues to describe its own package
  availability.
- Apply schema disclosure behavior to the application and additional schema
  references. Keep the versioned platform matrix's existing presentation.
- Both exports run on GitHub only. The owner performs the final merge.
