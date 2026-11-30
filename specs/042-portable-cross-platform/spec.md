# S042 Cross-platform portable qualification

The portable gallery has one Windows x64 ZIP, one Ubuntu desktop x64 tarball,
and one macOS Apple Silicon tarball with a Finder-launchable app. The three
archives identify one source revision. The macOS candidate uses no distribution
signature or notarization. Go's Apple Silicon linker signature remains intact.

## Acceptance

- Build and retain one exact archive per target with SHA-256 and embedded source
  identity. Do not run tests on the owner's Windows system. The owner's Windows
  launch observation is carried forward separately from the new archive build.
- Use hosted GitHub runners to qualify Ubuntu 24.04 x64 and macOS 15 ARM64.
  The Ubuntu desktop test opens the extracted executable, identifies the
  installed browser app window, and exercises gallery operations and lifecycle.
- Test open from Finder on macOS. Record what the unsigned app does under
  default policy, including a separate modeled quarantine case. Distinguish
  a launched window, an observed trust block, and an unavailable or inconclusive
  desktop observer. Preserve screenshots or diagnostics at the observed boundary.
- Run repository and extracted-package smoke for the applicable scopes.
  Keep the package bytes, smoke results, native launch and trust evidence
  identifiable independently.

S042 delivers a candidate branch and hosted evidence. Public version cutover is
reserved for S043.
