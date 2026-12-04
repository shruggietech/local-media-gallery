# S062 implementation plan

**Branch** `codex/s062-documentation-search`

**Spec** [Documentation search](spec.md)

## Technical context

The Next.js static site already generates `/search/<version>.json`.
Markdown, generated schema pages, and platform references share canonical
versioned routes. Use the current Node and Playwright toolchain and the
existing GitHub Qualification workflow for verification.

## Design decisions

1. Use one native search dialog from the documentation layout. Put its
   Search action in the visible mobile bar and desktop navigation. This
   shares one query, fetch lifecycle, set of accessible controls, and scope.
2. Extend the current generated search rows with optional headings. Make
   matching deterministic by relevance and generate bounded plain-text
   excerpts. Add declared generated references using existing route metadata
   and authored content. Preserve the current static per-version URL.
3. Exercise the lifecycle and posted search terms with hosted browser
   tests. Preserve the version picker, aliases and archived routing tests.
   Verify the published and no-release exports with the same cases where
   the content exists in both.

## Constitution check

No new dependency, runtime service, corpus source, release setting, or schema
contract is required. Ranking and search state stay local to the docs site.
The repo checks, tests and both site exports run on GitHub per owner direction.
Do not merge or publish a release.
