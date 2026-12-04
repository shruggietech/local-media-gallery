# S060 implementation decisions

- Use one chooser with ordinary anchors, preserving the existing bookmark
  and a working no-JavaScript path. A published release determines which
  archive links can be rendered.
- Keep the labeled illustration and place actions ahead of the preview
  at narrow widths. Use task links in place of isolated arrow glyphs.
- Retain native drawer and table semantics. Use the shared header rather
  than breakpoint-specific duplicate controls.
- The default candidate export excludes release data. Add the validated
  public record to a second candidate export and exercise the same new
  browser assertions. Preserve the separate exact-source publication gate.
