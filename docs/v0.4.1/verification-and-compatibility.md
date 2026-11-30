# Verification and compatibility

## Supported downloads

| Platform | Architecture | Portable package |
| --- | --- | --- |
| Windows | x64 | ZIP archive containing only `LocalMediaGallery.exe` |
| Linux | x64 | tar.gz archive with `LocalMediaGallery` |

Windows 11 x64 is the Windows desktop baseline. The current release verifies Windows packaging on the hosted runner. Ubuntu 24.04 x64 is the qualified Linux desktop. Both platforms require a supported installed browser. See the [platform matrix](../../schemas/v0.4.1/platform-matrix.json) and [launcher instructions](installation-and-distribution.md).

macOS support is discontinued. Previous macOS downloads and guidance belong to their historical releases and receive no ongoing platform support.

## What release verification covers

Release checks identify the exact source and packaged executable, verify the archive digests, and exercise the built gallery on the hosted Ubuntu desktop. The Linux desktop check launches through an installed Chrome browser in app mode and covers a real gallery window, image display, MP4 playback and seeking, folder selection, refresh, and quit and relaunch. The Windows verification extracts the ZIP, checks that it contains only the root executable, and verifies the executable's build identity. Media playback beyond tested fixtures depends on the installed browser.

The [tagged GitHub release](https://github.com/shruggietech/local-media-gallery/releases/tag/v0.4.1) is the source of published assets. Use its checksum file to verify the specific archive you downloaded.

## Upgrade boundaries

Extract the new archive independently from older installations. Your media files remain usable directly. The portable viewer has its own private state format and does not import older Full or Lite preferences, prepared thumbnails, or sidecars. Use the older version's instructions when removing an older installed package. [v0.3.0 installation guide](../v0.3.0/installation-and-distribution.md)

For an issue, provide the release version, operating system and architecture, browser, and the sequence that reproduces it. Remove private paths and session URLs from reports. [GitHub Issues](https://github.com/shruggietech/local-media-gallery/issues)
