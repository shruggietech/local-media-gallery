# S048 Implementation plan

## Decisions

- Resolve the selected asset in the existing authenticated gallery API. A
  request carries the gallery generation and media ID and revision. The host
  derives the companion filename from the indexed relative path and uses
  the confined gallery root to open it read-only. Release the active-gallery
  lock after opening the descriptor so reading or serving Details cannot
  delay a gallery change.
- Validate the legacy MakeIndex record against the pinned file family before
  extracting the two fields. Return the complete matching ExifTool entries
  as formatted JSON text so browser conversion cannot round large numbers.
  Respond with 204 when no conforming sidecar exists.
- Load on demand from the open Details panel. Scope the result to the current
  asset and abort obsolete requests. A native disclosure keeps Advanced
  collapsed initially and renders the received JSON as text.
- Stabilize the hosted runtime check at the source transition. Check the
  browser's active source and dimensions before checking actual pixels. Keep
  the first failure and enough sanitized context to identify its exact phase.
- Prepare v0.4.3 in the same PR, retaining released documentation snapshots.
  Run only GitHub tests. After green checks and at most two bot review rounds,
  hand off for owner squash merge. Publish the exact qualified main revision
  through the existing workflow and verify the public release and Pages.

## Verification

- Go coverage for valid, absent and invalid cases, read-only containment,
  revision checks and literal JSON preservation.
- GitHub portable packages on Windows and Ubuntu cover sidecar rendering and
  navigation plus the existing media, playback and persisted animation
  checks. Website checks cover v0.4.3 navigation and versioned documents.
- Release workflow repeats applicable checks on main and reads back public
  archive bytes, release record and documentation deployment.
