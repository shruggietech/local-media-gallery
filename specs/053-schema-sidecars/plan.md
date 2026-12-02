# S053 Implementation plan

1. Use the schema basename as a stable sidecar type and use the schema's
   title when present. Read declared `x-sidecar.patterns` in order. Resolve
   each `<Name>` or `<BaseName>` pattern beside the media and use the first
   valid file. Derive the existing type suffix when the schema omits naming
   patterns.
2. Embed the schema folder in the Go build. Use a pinned Draft 2020-12
   validator with format checking and a loader that refuses references
   outside the bundled schemas. Keep the original schema documents.
3. Reuse the Details endpoint and its existing file confinement. Open the
   adjacent sidecar handles under the gallery lock. Validate and read the
   raw JSON after releasing the lock. Keep legacy response keys.
4. Add a collapsed disclosure per valid sidecar. Reuse the existing raw
   JSON display and reset disclosures on media navigation.
5. Check the bundled schema contract and endpoint through Go tests and
   extend the packaged browser regression. Keep published snapshots intact.
