# Verification and compatibility

## Supported downloads

| Platform | Architecture | Portable package |
| --- | --- | --- |
| Windows | x64 | ZIP archive containing only `LocalMediaGallery.exe` |
| Linux | x64 | tar.gz archive containing only the executable `LocalMediaGallery` |

Windows 11 x64 is the Windows desktop baseline. The hosted runner verifies Windows packaging and the executable's startup scan. Ubuntu 24.04 x64 is the qualified Linux desktop. Both platforms require a supported installed browser. See the [platform matrix](../../schemas/v0.4.2/platform-matrix.json) and [launcher instructions](installation-and-distribution.md).

macOS support is discontinued. Previous macOS downloads and guidance belong to their historical releases and receive no ongoing platform support.

## What release verification covers

Release checks identify the exact source and packaged executable and verify the archive contents and digests. The hosted Ubuntu check launches the extracted executable through installed Chrome in app mode. It covers preferred subfolders and fallback discovery, image display, MP4 playback, folder selection, refresh, quitting, and relaunch. The extracted Linux gallery also verifies display and saving of embedded license notices offline. The hosted Windows check extracts the ZIP, verifies the executable's build identity, and exercises startup discovery with the extracted executable. Media playback beyond tested fixtures depends on the installed browser.

Use the checksum file from the [matching GitHub release](https://github.com/shruggietech/local-media-gallery/releases/tag/v0.4.2) to verify your downloaded archive.

## Upgrade boundaries

Extract the new archive independently from older installations. Your media files remain usable directly. The portable viewer has its own private state format and does not import older Full or Lite preferences, prepared thumbnails, or sidecars. Use the older version's instructions when removing an older installed package. [v0.3.0 installation guide](../v0.3.0/installation-and-distribution.md)

For an issue, provide the release version, operating system and architecture, browser, and the sequence that reproduces it. Remove private paths and session URLs from reports. [GitHub Issues](https://github.com/shruggietech/local-media-gallery/issues)
