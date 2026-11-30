# S050 Settings and ExifTool display

- **Branch**: `codex/s050-settings-and-exiftool-display`
- **Date**: 2026-11-30
- **Issues**: [#155](https://github.com/shruggietech/local-media-gallery/issues/155), [#157](https://github.com/shruggietech/local-media-gallery/issues/157)

## User stories

1. When I open Settings from the gallery toolbar, its panel opens by that
   control, and I can reach all the settings even in a narrow window.
2. When I expand the ExifTool details for an image, I can scan and copy the
   raw JSON without long lines wrapping through the sidebar.

## Requirements

- **FR-001** On wide windows open Settings near or on the same side as the
  toolbar Settings button. Constrain the panel within narrow viewports
  when the toolbar wraps or the room beside the button is limited.
- **FR-002** Preserve keyboard activation, Escape dismissal, focus return,
  and access to Settings actions and controls.
- **FR-003** Keep Advanced collapsed on open. Use smaller monospace text
  with readable JSON syntax colors in supported themes. Preserve existing
  line breaks and indentation. Let long lines scroll horizontally inside
  the JSON block with the rest of the viewer held within the viewport.
- **FR-004** Keep the exact complete JSON text selectable and copyable,
  including large integer lexemes and markup-like strings. Render sidecar
  values as text. Maintain the existing read-only metadata behavior.
- **FR-005** Verify the interaction and layout at wide and narrow widths
  against the extracted Windows and Ubuntu archives on GitHub.

## Scope

This slice adjusts the Settings and ExifTool presentation. The historical
Windows offline launch investigation is separate backlog work.
