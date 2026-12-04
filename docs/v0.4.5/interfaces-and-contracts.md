# Interfaces and contracts

## Launcher

Ordinary launch opens the directory beside the executable in the gallery window and [uses standard media subfolders when present](gallery-lifecycle.md#open-a-folder). An optional argument opens a complete folder of your choice. Quote paths that contain spaces.

```bash
./LocalMediaGallery "/home/me/Pictures/Trips"
```

On Windows, launch `LocalMediaGallery.exe` from File Explorer or pass it a folder from a shortcut or terminal. See [installation and distribution](installation-and-distribution.md).

The `--version` option reports the build identity. The Windows executable
also embeds the release version, product information, and copyright in
its [File Explorer details](installation-and-distribution.md#identify-the-executable). `--no-open` runs the local host without starting a browser and prints the launch URL on standard output when the process has a console. This mode is intended for controlled maintainer checks. The URL contains a private session token. Stop a headless session explicitly.

## Local browser interface

The app window and host exchange gallery, settings, and media requests on the machine's loopback interface. The launcher establishes the session and a gallery generation identifies the active folder. These routes are implementation details of the bundled app window. The supported end-user interface is the executable and its controls.

## Release records

Each portable archive contains just its target executable. Build evidence records the product version, build source, target, executable SHA-256, and archive SHA-256. The published `release.json` identifies the build source and archives. `SHA256SUMS.txt` on the release page covers the published portable archives. The master contract identifier is `urn:local-media-gallery:0.4.5`. See the [master JSON schema](../../schemas/v0.4.5/local-media-gallery.schema.json), [release record schema](../../schemas/v0.4.5/release-record.schema.json), and [platform matrix](../../schemas/v0.4.5/platform-matrix.json).
