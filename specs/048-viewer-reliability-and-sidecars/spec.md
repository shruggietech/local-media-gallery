# S048 Viewer reliability and MakeIndex details

- **Branch**: `codex/s048-viewer-reliability-and-sidecars`
- **Date**: 2026-11-30
- **Issue**: [#146](https://github.com/shruggietech/local-media-gallery/issues/146)

## User stories

### US1. Read the original name and ExifTool details

When I view renamed media with a MakeIndex file sidecar, I can see its
original filename in Details and expand Advanced to see the complete
ExifTool records. I can navigate or play the media normally whether its
sidecar is present or absent.

### US2. Qualify the packaged viewer reliably

When GitHub qualifies the extracted Windows or Ubuntu gallery, it waits for
the intended image source before checking actual rendered frames. A failure
identifies the fixture and surface so a decode error can be investigated.

## Requirements

- **FR-001** Read the selected asset's adjacent `<current filename>_meta.json`
  on demand when Details is open. Resolve it inside the current gallery root
  using the indexed asset identity. Both files are read-only.
- **FR-002** For a conforming legacy MakeIndex file sidecar, display top-level
  `Name` as **Original filename**. Treat applicable absent and null fields
  according to the pinned MakeIndex schema.
- **FR-003** Render complete `Metadata` entries whose `Source` is exactly
  `ExifTool` as plain JSON text in a default-collapsed **Advanced** section.
  Preserve nested fields and numeric precision.
- **FR-004** Omit Advanced when a valid sidecar has no ExifTool data. Omit both
  added details when the sidecar is missing, malformed or outside the format.
  Navigating to another item or gallery clears its predecessor's details.
- **FR-005** Keep the packaged animation and media pixel assertions. Wait for
  the intended frozen or live image to become the current loaded source and
  record the labeled phase, image surface, source state and errors on failure.
- **FR-006** Prepare synchronized v0.4.3 source, schema and documentation for
  the existing portable Windows and Linux publication workflow. Release from
  the author's squash merge only after hosted qualification.

## Acceptance

- **SC-001** Hosted extracted galleries display the original filename and
  full ExifTool data of a renamed fixture. Valid non-ExifTool, missing and
  invalid cases retain ordinary Details and show no inapplicable data.
- **SC-002** Item changes never expose stale details. Fixtures and sidecars
  retain their bytes, and media still renders.
- **SC-003** Both hosted browsers pass the existing WebM, animated WebP, GIF,
  APNG, restart, first-frame and large-thumbnail budget checks with explicit
  evidence for switching back to the live image.
- **SC-004** The PR has green GitHub qualification, at most two external bot
  review rounds and no unresolved findings before handoff for owner merge.
