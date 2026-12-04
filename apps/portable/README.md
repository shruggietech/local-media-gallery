# Local Media Gallery portable package

Browse local photos and videos in a folder and its subfolders. The gallery
uses a dedicated app window in an installed Microsoft Edge, Google Chrome,
Brave, or Chromium browser. The browser determines which formats it can
display or play.

| Release target | Launch |
| --- | --- |
| Windows x64 | In File Explorer, use **Extract All** on the ZIP. It contains one file. Double-click **LocalMediaGallery.exe**. Windows may show a trust prompt for an unsigned executable. |
| Linux x64 | Extract the tar.gz and run its only file, `./LocalMediaGallery`, in a desktop session. A supported browser must be on the executable search path. |

Check the Windows executable’s version in **Properties → Details** in File
Explorer. On Linux, run `./LocalMediaGallery --version`.

Place the executable alongside the media. Automatic launch prioritizes the
[recognized media subfolders](../../docs/v0.4.5/gallery-lifecycle.md#open-a-folder).
If none are present, it scans the executable directory. Choose **Open folder**
in the toolbar to scan an entire folder. **Folder path** accepts a path directly
if the native picker is unavailable.

Use grid, tiled, or list view. Search file and folder names, choose a subtree,
or filter for photos, videos, or favorites. Open an item to view it, use the
arrow keys to move between items, and press Escape to return. **Refresh**
discovers additions and removals.

Gallery indexes, favorites, and presentation preferences are kept in a
private per-device profile. You can move or share the media folder and
rediscover it on another computer. Select **Settings → Quit Local Media
Gallery** to stop the local host. Closing the app window also allows the
host to stop after sustained inactivity.

Read or save license notices from **Settings**. The release's
`SHA256SUMS.txt` file covers each portable archive. The build records the
version, source revision and digests in `evidence-<target>-build.json`
beside the archive.

## Schema sidecars

Viewer **Details** reads recognized JSON sidecars beside the active media
file. For `photo.webp`, it tries these filenames in order and uses the
first valid file for each schema.

| Schema | First | Second | Third | Fourth |
| --- | --- | --- | --- | --- |
| AI | `photo.AI.json` | `photo.webp_AI.json` | `photo.webp.AI.json` | `photo_AI.json` |
| MakeIndex | `photo.webp_meta.json` | `photo.meta.json` | `photo.webp.meta.json` | `photo_meta.json` |
| Nastia | `photo.webp_Nastia.json` | `photo.Nastia.json` | `photo.webp.Nastia.json` | `photo_Nastia.json` |

Each accepted sidecar has a collapsed section for its raw JSON. A MakeIndex file record also shows **Original filename** from `Name` and present **Advanced** ExifTool entries. If none of the MakeIndex patterns yields an accepted record, a historical `photo.webp_meta.json` can still supply those two fields. The viewer reads the original files in place, with a 16 MiB limit per sidecar.

To enroll another format, add a Draft 2020-12 `<type>.schema.json` file to
[`sidecar-schemas/`](sidecar-schemas/). Use a lowercase type containing
letters, digits, or hyphen-separated words. The package build embeds every
matching schema. Add an optional `x-sidecar` object with a `patterns` array
to declare the adjacent filenames in lookup order. `<FullName>` is the full
media filename, including its extension, and `<Name>` is an alias. `<BaseName>`
drops only the final extension. A schema without this annotation uses
`<FullName>_<type>.json` with lowercase, initial-capital, and uppercase type
suffixes. The optional schema `title` sets the section label. Schema
references resolve within the bundled directory.

## Maintainer commands

Run `npm ci` and `node apps/portable/build.mjs native` on the target host
to build its archive. The build uses Go 1.26.11 and the host's tar tool.
After installing Playwright Chromium, run `node apps/portable/qualify.mjs`
on the target host for the extracted-archive smoke test.
