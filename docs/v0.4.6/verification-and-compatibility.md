# Verification and compatibility

## Supported downloads

| Platform | Architecture | Portable package |
| --- | --- | --- |
| Windows | x64 | ZIP archive containing only `LocalMediaGallery.exe` |
| Linux | x64 | tar.gz archive containing only the executable `LocalMediaGallery` |

Windows 11 x64 is the Windows desktop baseline. The hosted runner verifies Windows packaging, File Explorer metadata, and startup discovery. Ubuntu 24.04 x64 is the qualified Linux desktop. Both platforms require a supported installed browser. See the [platform matrix](../../schemas/v0.4.6/platform-matrix.json) and [launcher instructions](installation-and-distribution.md).

macOS support is discontinued. Previous macOS downloads and guidance belong to their historical releases and receive no ongoing platform support.

## What release verification covers

Release checks identify the exact source and packaged executable and verify the archive contents and digests. The hosted Ubuntu check launches the extracted executable through installed Chrome in app mode. It covers preferred subfolders and fallback discovery, image display, MP4 playback, folder selection, refresh, quitting, and relaunch. The extracted Linux gallery also verifies display and saving of embedded license notices offline. The hosted Windows check extracts the ZIP, verifies the executable's build
identity and native version information, opens File Explorer Details, and
exercises startup discovery. The Ubuntu feasibility check records what
the file manager shows for the extracted binary and verifies `--version`.

Hosted Edge on Windows and Chrome on Ubuntu check VP8 and VP9 WebM playback and seeking, still WebP rendering, and first-frame and animated rendering for WebP, GIF, and APNG. They check centered viewer controls, bounded image panning, and wheel zoom with ordinary and reduced motion. Both also check the Settings dialog, keyboard dismissal and focus, and
embedded license notices. Sidecar checks cover schema-driven names, Meta
precedence, historical fallback, and missing or invalid JSON. They verify
keyboard focus, the pinned header, formatting, folding, original-text
fallback, and clipboard readback. Media playback beyond tested fixtures
depends on the installed browser.

Use the checksum file from the [matching GitHub release](https://github.com/shruggietech/local-media-gallery/releases/tag/v0.4.6) to verify your downloaded archive.

## Upgrade boundaries

Extract the new archive independently from older installations. Your media files remain usable directly. The portable viewer has its own private state format. Use the older version's instructions when removing an older installed package. [v0.3.0 installation guide](../v0.3.0/installation-and-distribution.md)

For an issue, provide the release version, operating system and architecture, browser, and the sequence that reproduces it. Remove private paths and session URLs from reports. [GitHub Issues](https://github.com/shruggietech/local-media-gallery/issues)
