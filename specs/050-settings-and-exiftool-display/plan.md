# S050 Implementation plan

1. Use the existing Settings dialog and its local stylesheet. Dock the panel
   on the toolbar's leading side on wide windows. Keep the narrow layout
   inside the viewport and retain the existing dialog focus and dismissal.
2. Keep the ExifTool JSON in the existing Advanced disclosure. Render smaller
   monospace text with safe syntax spans that preserve exact lexical text.
   Preserve indentation and confine horizontal scrolling to the JSON block.
   Keep keyboard scrolling available when that block has focus.
3. Preserve plain text as a fallback when a large value would create an
   impractically large number of syntax spans. Keep the full raw text in
   that case and defer decoration until the disclosure is opened.
4. Extend the hosted package check for wide and narrow Settings geometry,
   keyboard activation and focus return, and for ExifTool token coloring,
   exact copyable text, overflow, and collapsed default. Keep the existing
   sidecar and playback regressions.
5. Run verification on GitHub only. Push and open the official PR, address
   findings within two bot review rounds, and hand the green PR to the
   owner for final review and merge.

Update the Unreleased changelog and leave the v0.4.3 release snapshot intact.
