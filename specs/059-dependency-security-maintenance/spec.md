# S059 dependency and security maintenance

## Requirements

- Evaluate and conclude the open Dependabot proposals and alerts. Apply scoped
  patched versions across the affected npm workspaces and retained Cargo lock.
- Install the adopted Python pins on hosted Windows and Ubuntu. Verify the
  existing vendored GLib fix before dismissing its version-only alert.
- Include the bundled PrismJS license in portable embedded notices.
- Verify current secret scanning, Code Scanning, Code Quality and CI status.
  Record the disposition of each finding and original PR.

## Acceptance

Regular Windows, Ubuntu and website qualification passes on GitHub. The
hosted pinned dependency jobs pass. Both packaged viewers serve the PrismJS
notice while retaining their single-executable archives. Recheck the default
branch dependency graph and the live alert queues after merge.
