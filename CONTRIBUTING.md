# Contributing

## Current workflow

Read the [constitution](.specify/memory/constitution.md) and the [v0.4.7 product documentation](docs/v0.4.7/index.md). The current viewer is a Go executable with an embedded browser interface. Windows x64 and Linux x64 are the portable release targets. Keep public behavior in the versioned guide and implementation plans in `specs/`.

Use [GitHub Issues](https://github.com/shruggietech/local-media-gallery/issues), milestones, and the [repository Project](https://github.com/orgs/shruggietech/projects/8) for tracking. Check existing issues before opening one. Include the version or commit, operating system, architecture, browser, reproduction steps, and the observed result. Remove private media, paths, and session URLs. Use [private vulnerability reporting](SECURITY.md) for security findings.

## Checks

Builds use Node 24 or newer, Go 1.26, and the host archive tools. Repository verification also uses the pinned brand proof tools. To build the portable archive for the current host and run the repository checks:

```text
npm ci
node apps/portable/build.mjs native
npm run check
npm test
npm run check:docs
```

Use `npm run build:site`, `npm run check:site`, and `npm run test:site` for the website. Its rendered checks use the pinned browser.

Run interactive qualification only on an isolated runner. Hosted Windows verifies ZIP extraction, build identity, File Explorer metadata, and the extracted executable's startup scan. Hosted Ubuntu 24.04 verifies the executable-only archive, offline notices, folder discovery, browser playback, and the standalone gallery window. Record preparation, qualification, and combined times separately. The advisory target is 660 seconds, the hard limit is 900 seconds, and the finalization reserve is fifteen seconds. See [verification and compatibility](docs/v0.4.7/verification-and-compatibility.md).

## Style and provenance

Save text as UTF-8 without BOM and use LF line endings. Use soft-wrapped Markdown, one H1, language-labelled code fences, and top-down Mermaid flowcharts. Keep release history in [CHANGELOG.md](CHANGELOG.md). Align software, the versioned guide, and the master JSON schema for each release.

Read the delivered [consumer contract](brand/kit/enforcement/consumer-contract.json) and [implementation guidance](brand/kit/enforcement/IMPLEMENTATION.md) before changing brand or interface assets. Governed kit bytes come from `scripts/sync-brand-kit.mjs`. On Windows, launch console children with a hidden-process guarantee and redirected, noninteractive I/O.

## Release changes

Use focused conventional commits. Summarize the changed behavior, affected scope, verified checks, and remaining limits in the pull request. Keep published product availability tied to the canonical release record. Follow the approved merge and publication workflow. Release notes are short highlights and end with a link to the [changelog](CHANGELOG.md).
