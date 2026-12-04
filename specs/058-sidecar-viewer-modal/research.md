# S058 implementation decisions

- Use a native modal alongside the media dialog so Escape, keyboard navigation,
  and focus are scoped to the active dialog. Share shell geometry with
  Settings and reuse the app's focus behavior and brand button components.
- Build the displayed filename, native path and original source from the
  already accepted adjacent-file match. The clipboard path can be copied
  without introducing a general file lookup.
- Use a bundled JSON grammar and render its text as React text nodes.
  Re-indent lexemes directly to preserve duplicate keys, number spelling
  and string escapes. Bound rich rendering and retain the complete source
  in the fallback viewer.
- Keep the original source and ExifTool projection distinct. The projection
  belongs to Meta and has no independent copy target.
