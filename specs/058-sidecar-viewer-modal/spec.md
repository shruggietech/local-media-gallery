# Feature specification for S058 Sidecar viewer modal

**Status**: Approved for implementation
**Issue**: [#173](https://github.com/shruggietech/local-media-gallery/issues/173)

## User scenarios and testing

### User story 1 (P1) Open and dismiss a sidecar

1. An asset with several recognized sidecar files has one filename action per
   selected file under **Sidecar files** in **Details**. Assets without recognized
   files omit the section.
2. Opening a file shows one read-only modal with the same dimensions as Settings.
   Its persistent header shows the actual filename, adjacent **Copy Path** and
   **Copy Data** buttons, and an icon-only **X** at the right.
3. Clicking the X or the backdrop, or pressing Escape, closes the modal. The
   active asset and Details stay open and focus returns to the launcher. Gallery
   shortcuts stay inactive while the sidecar modal has focus.

### User story 2 (P1) Read and copy the selected file

1. Minified JSON opens with readable indentation, small monospace text,
   offline syntax colors, and nested object and array folding by mouse or keyboard.
2. **Copy Path** writes the file's full native path. **Copy Data** writes its
   complete original text, even while showing folded, formatted or projected
   content. Success and failure feedback keep the modal open.
3. Large or very dense inputs remain available in full as plain text. All modes
   retain long lines and horizontal scrolling and render markup-like text literally.

### User story 3 (P2) Read the existing MakeIndex details

The original filename remains a fact in Details. When present, the ExifTool
projection is available under a collapsed **Advanced ExifTool** section in the
same Meta modal. An already recognized historical MakeIndex file has the same
full-source view and copy actions as a formal file.

## Requirements

- **FR-001** Use the existing authenticated Details lookup and candidate
  precedence. Derive resolved filename, full native path and original source
  from the selected adjacent file. Keep all existing file and schema checks.
- **FR-002** Provide one named launch action per selected sidecar and one
  reusable, Settings-sized dialog with a fixed header and scrolling body.
- **FR-003** Support backdrop, icon and Escape dismissal with launcher focus
  restoration, keyboard containment, and preservation of the underlying asset.
- **FR-004** Copy the full native path or exact UTF-8 source text on the matching
  user gesture. Show clipboard feedback. Preserve original file bytes.
- **FR-005** Format through whitespace changes only. Preserve field order,
  duplicate keys, number lexemes and string escapes. Offer the original text.
- **FR-006** Bundle a lightweight highlighter and support independent,
  accessible object and array folding. Preserve small text, readable themes,
  unwrapped scrolling and full plain-text fallback.
- **FR-007** Preserve existing original-filename and ExifTool projections for
  formal and compatible historical MakeIndex files.

## Success criteria

- **SC-001** Packaged Edge on Windows and Chrome on Ubuntu verify the launch
  section, Settings geometry, compact layout, fixed header, and equivalent
  dismissals and focus return.
- **SC-002** Clipboard readback confirms the selected absolute path and whole
  original source even when a nested value is folded. Clipboard denial displays
  feedback without dismissing the modal.
- **SC-003** Fixtures exercise offline highlighting and folding, original-source
  access, large-source fallback, source fidelity, literal markup, matching
  precedence, and historical projection.

## Clarifications

- A projection is part of the physical Meta file, so it has no separate launcher
  or path. Copy Data always copies the entire physical file.
- The existing admission limit still applies to candidate files. Plain text is
  the fallback for an admitted source that exceeds the rich-rendering budget.
- Run tests on GitHub. The slice ends with CI and reviews complete on the PR
  and owner handoff for squash merge.
