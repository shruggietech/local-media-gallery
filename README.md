# Local Media Gallery

Your media presented beautifully.

Local Media Gallery opens photos and videos from an existing folder and its subfolders. A small portable executable starts the gallery in a dedicated window powered by an installed browser. Choose Grid, Tiled, or List view, search names and folders, mark favorites, or open an item for a closer look.

## Download and open

Get the archive for your system from the [Local Media Gallery v0.4.1 release](https://github.com/shruggietech/local-media-gallery/releases/tag/v0.4.1). The release's `SHA256SUMS.txt` lists the expected archive checksums.

| Platform | Archive | Launch |
| --- | --- | --- |
| Windows x64 | `local-media-gallery-windows-x64-v0.4.1.zip` | Use **Extract All**, then double-click **LocalMediaGallery.exe**, the only file in the ZIP. |
| Linux x64 | `local-media-gallery-linux-x64-v0.4.1.tar.gz` | Extract the archive, then run `./LocalMediaGallery` in a desktop session. Ubuntu 24.04 x64 is the qualified Linux target. |

Install Microsoft Edge, Google Chrome, Brave, or Chromium before opening the viewer. Linux also needs the browser executable on the search path. macOS support has ended. [Installation and distribution](docs/v0.4.1/installation-and-distribution.md)

The app initially browses the directory beside its executable. Choose **Open folder** and enter or browse to the location of your media. Use **Refresh** after adding or removing files. Originals stay in place. Favorites and settings are saved in a private profile on the current device.

The installed browser determines which file formats play or display. The [browsing and playback guide](docs/v0.4.1/browsing-and-playback.md) explains controls, shortcuts, and format behavior.

## Documentation and support

Use the [v0.4.1 documentation](docs/v0.4.1/index.md) or the [official website](https://localmedia.gallery/) for the current product. Older Full and Lite downloads have their own versioned guides, including the [v0.3.0 guide](docs/v0.3.0/index.md). The [changelog](CHANGELOG.md) records release changes.

Use [GitHub Issues](https://github.com/shruggietech/local-media-gallery/issues) for support and bug reports. Report security vulnerabilities using [SECURITY.md](SECURITY.md).

## Build and contribute

Maintainers need Node 24 or newer, Go 1.26, and the host archive tools. The [contribution guide](CONTRIBUTING.md) describes repository conventions.

```text
npm ci
node apps/portable/build.mjs native
npm run check
npm test
npm run check:docs
```

Build the documentation website with `npm run build:site`. Its download links follow the canonical published release record. The [brand integration guide](docs/v0.4.1/brand.md) describes the pinned kit and maintainer commands.

Source and original documentation use [Apache 2.0](LICENSE). Third-party and upstream asset notices are listed in [NOTICE](NOTICE).

A [ShruggieTech](https://shruggie.tech/) project.
