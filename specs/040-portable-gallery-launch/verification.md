# S040 verification

## App-window candidate

- Source `5b3db3e7078e29195a625b32951f8e008327c696`.
- Windows x64 archive SHA-256 `0ed6faa420200edbe7a9e6c01fd2a2259cc3be4cf8deaae085ad761673b13ae2`.
- Executable SHA-256 `6ed6d410b8ee4ed8ececb3ba491853c34a222cfd8edbf57be407711497803496`.

Repository and documentation checks passed. The Windows test suite passed
399 tests with three platform skips. Go tests and the extracted-archive
Chromium smoke passed. The smoke rendered the fixture image, played and sought
the MP4, checked that the toolbar has no logo, switched and refreshed folders,
verified original bytes, and checked Quit and reopening. This smoke uses
`--no-open`. An additional offscreen check of the same executable in installed
Edge 158.0.4370.45 decoded the red fixture and sought the MP4 to 1.5 seconds.

## Isolated Windows desktop

Windows Sandbox extracted the archive through Windows Compressed Folders and
matched the executable hash. Explorer double-click started the exact
executable. The observer timed out waiting for a foreground app window and did
not capture the window or any rendered pixels. The revised observer attributed an installed Edge app-mode window to the
exact executable and found the gallery document after focusing it. Edge
received the app-mode flag and dedicated profile. The observer then flagged
visible tab or address controls without identifying which control. The test
stopped before checking native image pixels, MP4, Quit or relaunch. The
absence of browser chrome remains unverified. Sandbox was stopped and
reported no running instance.

The earlier tab-opening build and initial Extract All wizard automation
timeout remain diagnostic evidence. The literal Extract All wizard did not
supply a passing receipt. The ZIP passed Windows Compressed Folders extraction.
