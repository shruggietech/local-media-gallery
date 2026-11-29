# S040 Portable gallery launch and viewing

## User story

On Windows x64, extract one ZIP with File Explorer, double-click
`LocalMediaGallery.exe` and use the gallery in a dedicated window provided
by an installed browser. The toolbar makes its space available to controls.
The executable's directory is the initial gallery. Select another folder and
browse nested photos and videos without an installation or network service.

## Requirements

- FR-01. The ordinary no-argument launch opens an app-mode window after the
  local listener is ready. The launcher never opens a regular browser tab.
  Launching or reusing a browser process cannot stop the host.
- FR-02. Keep folder selection, recursive browse, media viewing, MP4 play and
  seek where supported by the browser, refresh and read-only gallery input.
- FR-03. Quit stops the host. A subsequent double-click opens a new working
  session, including when the browser remains open.
- FR-04. The Windows ZIP must be Explorer-extractable and include the
  executable, its source revision and digest, launch instructions and notices.
- FR-05. The toolbar omits the gallery logo.

## Acceptance

On an isolated Windows desktop, extract the exact ZIP, double-click the
executable without flags, and verify a dedicated window with no regular
browser tab controls renders a nested image and plays and seeks a fixture
video. Select a folder, observe refresh,
quit, and double-click again. Retain the existing package-integrity and
functional checks, the source and archive digests, and the observed launch
method. Explorer shell extraction and headless checks alone do not establish
desktop double-click acceptance.

Windows x64 is the elected handoff. The published v0.3.0 contracts, other
desktop targets, editions, installers, updaters and codec bundles are outside
this slice.
