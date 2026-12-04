# S060 Homepage download and mobile navigation

**Issues** [#181](https://github.com/shruggietech/local-media-gallery/issues/181), [#183](https://github.com/shruggietech/local-media-gallery/issues/183), [#186](https://github.com/shruggietech/local-media-gallery/issues/186)

## User scenarios

1. A visitor sees **Download latest release** first and **Read the
   documentation** second. The primary action reaches one nearby chooser
   with direct Windows and Linux links, checksums and release notes.
2. The homepage describes browsing local photos and videos. The preview is
   clearly labeled and the walkthrough leads to the matching documentation.
3. A compact-screen reader can traverse the shared header in visual
   order, dismiss the docs drawer and resume from its opener, and reach
   the hidden columns of a wide table by keyboard.

## Requirements

- **FR-001** Use one canonical package list and native links. A published
  export exposes its version and actual Windows and Linux assets. An
  export without a release shows truthful availability and usable docs.
  Opening the package chooser does not require JavaScript.
- **FR-002** Use visible task links for opening a folder, finding media,
  and opening an item. Resolve the elected guide version and preserve valid
  destinations when a retained baseline uses different headings.
- **FR-003** Align the mobile header’s visual and forward and reverse tab
  order. Keep visible focus and a working skip link.
- **FR-004** Keep the native docs drawer focus behavior and improve
  discovery and access for horizontally scrolling tables while retaining
  native table semantics.

## Success

The hosted site run verifies a canonical published-release export and the
no-release export. Cover desktop and mobile action order, both themes,
no-JavaScript download navigation, 320 and 390 CSS-pixel reflow, 200% text,
the docs drawer, and keyboard table scrolling. The slice ends at the
review-ready PR for owner merge.
