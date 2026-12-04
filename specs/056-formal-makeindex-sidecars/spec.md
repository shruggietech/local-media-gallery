# S056 Formal MakeIndex sidecars and v0.4.5

## Scope

[Issue #170](https://github.com/shruggietech/local-media-gallery/issues/170)
replaces the preferred MakeIndex sidecar path with formal schema validation.
After the reviewed squash merge, qualify the release on GitHub and publish
v0.4.5 for Windows and Ubuntu.

## User stories

- A viewer opening an asset with a valid MakeIndex sidecar can see its
  original filename, any existing ExifTool view, and the full source JSON in
  a collapsed MakeIndex section beside any AI or Nastia sections.
- A viewer with an older gallery can still see the recognized original
  filename and ExifTool fields from a historical sidecar.

## Requirements

- FR-001 Bundle the supplied Draft 2020-12 schema unchanged and validate it
  offline through the shared registry. Support FullName and BaseName, keeping
  Name as an alias for existing bundled schemas.
- FR-002 Use the first qualifying adjacent file in declared order. Skip
  malformed, schema-invalid, and directory records in formal selection.
  Require a nonempty original filename for the media Details view.
- FR-003 Project the original name and ExifTool records from that same
  validated file. Preserve the source text in the collapsed MakeIndex
  section and the existing no-wrap ExifTool presentation.
- FR-004 If no formal file matches, recognize the historical full-name
  underscore sidecar using the legacy file checker. Only its existing
  original name and ExifTool fields are shown. Adjacent sidecars are
  read-only and use existing rooted regular-file and size limits.
- FR-005 Prepare aligned v0.4.5 product, documentation, schema, and changelog
  sources. After a green reviewed PR and authorized squash merge, qualify
  exact main, publish the version, and verify the public archives and site.

## Success criteria

- SC-001 Go regressions cover filename lookup, precedence, formal versus
  historical projection, and invalid file rejection.
- SC-002 Packaged browser checks on hosted Windows and Ubuntu confirm all
  three sidecar types coexist with independent collapsed sections.
- SC-003 Public v0.4.5 contains one verified portable archive per supported
  platform and current documentation.
