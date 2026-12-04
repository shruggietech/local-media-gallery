# S062 Documentation search

**Feature branch** `codex/s062-documentation-search`

**Created** 2026-12-04

**Issue** [#185](https://github.com/shruggietech/local-media-gallery/issues/185)

## Story 1 — Find the right documentation

A mobile or desktop reader opens **Search** directly from the documentation
layout. The search interface shows the version whose page the reader is on.
Choosing a different version in the selector leaves this scope in place until
**Open version** navigates. The reader can use the keyboard to open search,
enter a query, follow a result, dismiss search and return focus to its trigger.

- **FR-001** Provide a visible, labeled Search action on desktop and on mobile
  with the chapter drawer closed. Search has an accessible input and scope.
- **FR-002** Keep selection and search scope tied to the displayed version.
  Returned results resolve to canonical pages in that version.
- **FR-003** Distinguish loading, empty input, matches, no matches and
  unavailable index. Expose concise live status text, keep result links in
  normal tab order, and preserve a path to chapter navigation on failure.

## Story 2 — Recognize a relevant result

A reader searching for `sidecar` can identify **Metadata and sidecars** among
incidental mentions. Searches for `download` and `schema` find applicable
setup or reference pages. Each result offers a short excerpt.

- **FR-004** Prefer title matches, then heading matches, then body matches.
  Match basic singular and plural forms and make tied results deterministic.
- **FR-005** Include the application schema, release-record schema and
  platform matrix wherever those canonical references exist for that version.
- **FR-006** Show a short, plain-text result excerpt. The wider result index
  and browser processing reuse the existing static site and local index.

## Acceptance

GitHub tests the published-release and no-release exports at desktop and
mobile widths. Both verify direct entry, keyboard use, version scope, query
relevance, context, and the loading, empty, no-match and unavailable states.
The existing version-switching and route checks still pass. The slice ends
with the reviewed PR open for owner merge.

## Clarifications

- The search scope is the displayed version during a pending version choice.
- No-release search covers references present in that export and does not
  imply any archive is available. Generated pages join the versioned index.
- Changelog and schema disclosure navigation belong to #187.
