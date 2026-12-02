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
[recognized media subfolders](../../docs/v0.4.4/gallery-lifecycle.md#open-a-folder).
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
file. For `photo.webp`, use `photo.webp_Nastia.json` or
`photo.webp_AI.json`. Each validated sidecar has its own collapsed section
for the raw JSON. The existing `photo.webp_meta.json` MakeIndex display is
also available.

To enroll another format, add a Draft 2020-12 `<type>.schema.json` file to
[`sidecar-schemas/`](sidecar-schemas/). Use a lowercase type containing
letters, digits, or hyphen-separated words. The package build embeds every
matching schema. Name the adjacent file
`<complete media filename>_<type>.json`. For the type suffix, the viewer
tries lowercase, initial capitals, then uppercase and uses the first
readable regular file. Set the optional schema `title` to choose the
section label. References can resolve within the bundled schemas. Missing
or invalid sidecars have no section, and the viewer reads originals in
place. Each sidecar has a 16 MiB limit.

## Maintainer commands

Run `npm ci` and `node apps/portable/build.mjs native` on the target host
to build its archive. The build uses Go 1.26.11 and the host's tar tool.
After installing Playwright Chromium, run `node apps/portable/qualify.mjs`
on the target host for the extracted-archive smoke test.
