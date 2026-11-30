# S043 Portable public release

Publish Local Media Gallery v0.4.0 as one Windows x64 ZIP and one Linux x64
tar.gz. Both packages open the same local gallery in a dedicated window of a
supported installed browser. macOS support ends with the portable redesign.
Earlier tagged releases and versioned documentation remain historical.

## Acceptance

- R1. GitHub publishes the v0.4.0 tag and both portable downloads from
  qualified main. The release lists SHA-256 checksums and a versioned
  machine-readable release record.
- R2. The build manifest and executable identify the version and exact source.
  No supported macOS build, public asset, current platform row or active CI
  entry remains.
- R3. Versioned docs, site, README, schema and pack-in instructions match the
  released viewer. Older snapshots are selectable for users on earlier releases.
- R4. Run repository, site and applicable portable checks on hosted workers.
  Verify Ubuntu desktop launch and gallery operations and verify the Windows
  archive in its hosted build scope. No workstation Windows tests.
- R5. Read back the public release assets, checksums, version and docs routes.
  Public release notes summarize the portable viewer and link to the changelog.
