# S052 Portable executable metadata

- **Branch**: `codex/s052-portable-executable-metadata`
- **Date**: 2026-12-02
- **Issue**: [#161](https://github.com/shruggietech/local-media-gallery/issues/161)

## User story

A user can identify the Windows portable executable, including its actual
release version and copyright, in File Explorer before opening the app.
An Ubuntu user gets comparable file-manager information wherever the
existing portable executable supports it.

## Requirements

- **FR-001** Embed Windows version metadata in the packaged executable.
  Provide the file description, product name, copyright, file version,
  product version and resource language. Derive the versions from
  `VERSION` and the copyright from the product `NOTICE`.
- **FR-002** On hosted Windows, inspect the exact extracted candidate in
  Explorer **Properties → Details** and record what the regular hover
  tooltip displays. Cross-check the native fields and fixed numeric
  versions against the release version and `--version`.
- **FR-003** On hosted Ubuntu, inspect the exact portable ELF with its
  supported file manager. Report the available fields and keep
  `--version` usable. Adopt Linux-native metadata only if the file
  manager can expose it within the existing single-executable archive.
- **FR-004** Qualify both single-executable archives and the website on
  GitHub. Keep the existing browser launch behavior and report the
  platform evidence separately.
- **FR-005** Prepare the next patch release, v0.4.4, with aligned software,
  documentation and schemas. Publish only from reviewed, owner-merged
  main through the verified release workflow and check public readback.

## Acceptance

Explorer shows the correct version, description, product name and copyright
on the extracted Windows EXE. Where Explorer exposes the metadata language,
record it as the resource language. Capture the Ubuntu Properties result and
its practical limits. Leave PR review and squash merge to the owner.
