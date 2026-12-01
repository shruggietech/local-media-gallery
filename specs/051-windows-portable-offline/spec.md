# S051 Windows portable offline verification

- **Branch**: `codex/s051-windows-portable-offline`
- **Date**: 2026-11-30
- **Issue**: [#123](https://github.com/shruggietech/local-media-gallery/issues/123)

## User story

A Windows user can launch the publicly shipped portable gallery through its
normal executable entry point and open a local image without external
network access.

## Requirements

- **FR-001** Use the public Windows x64 v0.4.3 ZIP. Verify its published
  size and SHA-256, its sole root executable, and the extracted executable's
  verified digest before launching it.
- **FR-002** Use only an isolated GitHub-hosted Windows desktop. Check
  desktop and launch readiness. Start the exact executable normally with
  no arguments. Attribute the dedicated installed-browser app window to
  that launch and assert actual red fixture pixels in the opened viewer.
- **FR-003** Record one online control and two fresh offline launches. Verify
  external connectivity before isolation, actual external denial while
  isolated, and retained loopback access. Start each launch with fresh
  portable profile state.
- **FR-004** Restore runner networking and retain restoration evidence
  regardless of the launch result. Preserve the first failed phase
  separately from cleanup. Desktop and network readiness failures leave
  the portable behavior unverified.
- **FR-005** Run ordinary CI and the dedicated campaign on GitHub. Link
  evidence to #123 and distinguish a current portable reproduction from
  the historical MSI and WebView2 failure.

## Scope

This is a verification slice. Use the released portable executable, leave
application behavior intact, and hand the PR to the owner for review and
squash merge.
