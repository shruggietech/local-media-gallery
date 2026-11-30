# S042 verification

## Earlier observations

1. [Run 46330996025](https://github.com/shruggietech/local-media-gallery/actions/runs/46330996025)
   showed the modeled-quarantine alert on a fresh VM. It stayed on screen during
   the untouched-copy test, making that second observation inconclusive.
2. [Run 46331512714](https://github.com/shruggietech/local-media-gallery/actions/runs/46331512714)
   ran the untouched copy first. Finder opened the window and the host served
   the fixture. The captured frame preceded the gallery paint, so the final
   verifier waits for visible gallery controls before accepting the frame.

## Final candidate

GitHub Actions [run 46331903386](https://github.com/shruggietech/local-media-gallery/actions/runs/46331903386) completed successfully at
`2026-11-29T19:59:19-05:00` for source
`657c2e0fe43c22a040ca0c7da0f5d6ce303fe6df`. The candidate uses the installed
browser and ships one portable archive for each tested target.

| Target | Archive and evidence | Bytes | Archive SHA-256 | Hosted job |
| --- | --- | ---: | --- | --- |
| windows-x64 | [local-media-gallery-windows-x64-657c2e0fe43c.zip](https://github.com/shruggietech/local-media-gallery/actions/runs/46331903386/artifacts/15337429702) | 5120354 | `eda1f7ddc94dc87927270bd214a872454a3f4de9852ba42a9f67f212625bfe26` | [Job](https://github.com/shruggietech/local-media-gallery/actions/runs/46331903386/job/141563432037) |
| linux-x64 | [local-media-gallery-linux-x64-657c2e0fe43c.tar.gz](https://github.com/shruggietech/local-media-gallery/actions/runs/46331903386/artifacts/15337284980) | 5107703 | `f3e7f86cc5f5b5d67683017e61181a699b5d39e2705c8568d8588966efadcae2` | [Job](https://github.com/shruggietech/local-media-gallery/actions/runs/46331903386/job/141563431648) |
| macos-arm64 | [local-media-gallery-macos-arm64-657c2e0fe43c.tar.gz](https://github.com/shruggietech/local-media-gallery/actions/runs/46331903386/artifacts/15338197760) | 4816586 | `af5179b4a843445a9ee846d85215f78893f2a0f8a897f8088ee2f5de0c7ae64b` | [Job](https://github.com/shruggietech/local-media-gallery/actions/runs/46331903386/job/141563431923) |

Downloaded all three artifacts and recomputed the archive and executable
SHA-256 digests. Each archive contained one target executable at the documented
path. The archives' `BUILD.json` records and the Ubuntu and macOS test
receipts matched the source revision and downloaded bytes.

## Runtime observations

- **Ubuntu 24.04 x64.** Started the extracted executable with no arguments
  on an isolated X11 display. Installed Chrome opened a dedicated app window
  with no tab strip or address bar. The native test verified rendered photos,
  MP4 playback and seek, refresh, typed selection of a read-only folder,
  original bytes, Quit, and relaunch. Folder cancellation was checked in the
  gallery dialog. No Linux native file-picker or physical desktop was used.
- **macOS 15.8.2 Apple Silicon.** Sent Finder an Open command for the exact
  extracted `LocalMediaGallery.app`. The untouched extraction opened a
  dedicated Chrome window and rendered the photo placed beside the app.
  `untouched.png` captures the rendered window. Finder then opened an
  independent extraction marked with `com.apple.quarantine`. Gatekeeper
  displayed “LocalMediaGallery is damaged and can’t be opened,” and no
  gallery window opened for that copy. `modeled-quarantine.png` captures the
  alert. Assessments were enabled before and after both observations. The app
  has the Go linker’s ad hoc executable signature, with no Developer ID
  signature or notarization. The quarantine marker modeled a downloaded
  copy. Public download behavior remains unverified.
- **Windows x64.** GitHub built the ZIP. Archive contents and hashes matched
  the manifest. No local Windows tests were performed. The owner’s earlier
  launch result applies to the previous Windows candidate.

Ubuntu ran the repository check and test scripts behind `npm run check` and
`npm test`. The suite reported 395 passes, seven skips, and zero failures.
Documentation checks passed. Ubuntu and macOS both passed extracted-archive
smoke for gallery navigation, image pixels, MP4 seek, refresh rollback, folder
switch, read-only access, and restart persistence.

| Host | Preparation | Qualification | Combined | Qualification finished (UTC) |
| --- | ---: | ---: | ---: | --- |
| Ubuntu | 56.931 s | 55.134 s | 112.065 s | `2026-11-30T00:58:48.065Z` |
| macOS | 48.146 s | 88.739 s | 136.930 s | `2026-11-30T00:59:13.930Z` |

Both runtime jobs finished within the 660-second advisory target and
900-second hard limit with the 15-second finalization reserve. Windows ran
the package build on the hosted worker. S042 is a candidate. Public macOS
first-open trust remains a release issue.

## Download follow-up and release decision

On November 30, 2026, [the hosted first-open follow-up](https://github.com/shruggietech/local-media-gallery/actions/runs/46375091402)
used the exact Mac archive above. Chrome downloaded the archive from a local
HTTP endpoint on the Mac runner. Archive Utility extracted the download with
the OS download marker intact on the bundle and executable. The archive and
executable SHA-256 digests matched the original S042 artifact.

Finder blocked the extracted app, displaying “LocalMediaGallery is damaged
and can’t be opened.” After dismissing the alert, the Security section of
Privacy & Security showed no **Open Anyway** option. Gatekeeper remained
enabled. The screenshots and test receipt are in the
[first-open evidence](https://github.com/shruggietech/local-media-gallery/actions/runs/46375091402/artifacts/15356810425).

The portable release matrix is now Windows x64 and Linux x64. The Mac result
is retained as development evidence.

The [two-target run](https://github.com/shruggietech/local-media-gallery/actions/runs/46375469130)
passed at `2c3c139cf08c4f3099e1262c4edd0f37592c7b76`. The Ubuntu repository, documentation,
archive smoke, and native Chrome app-window tests passed. Windows completed
the hosted build. The two downloaded archives and their embedded executable
digests matched their manifests. No Windows desktop test was run.

| Target | Artifact | Archive SHA-256 |
| --- | --- | --- |
| windows-x64 | [local-media-gallery-windows-x64-2c3c139cf08c.zip](https://github.com/shruggietech/local-media-gallery/actions/runs/46375469130/artifacts/15355484901) | `bf5a41c11133addddd2d78a0995ed6b6183650d9f4d480862c56cb6e90a24b52` |
| linux-x64 | [local-media-gallery-linux-x64-2c3c139cf08c.tar.gz](https://github.com/shruggietech/local-media-gallery/actions/runs/46375469130/artifacts/15355808773) | `69eb785bc240a64c37ca51cedc44c9f622cdbbb9852d9ee4c6216819ce98b030` |
