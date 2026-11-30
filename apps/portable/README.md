# Local Media Gallery portable candidate

Browse local photos and videos in a folder and its subfolders. The gallery
uses a dedicated app window in an installed Microsoft Edge, Google Chrome,
Brave, or Chromium browser. The browser determines which formats it can
display or play.

| Candidate | Launch |
| --- | --- |
| Windows x64 | In File Explorer, use **Extract All** on the ZIP and double-click **LocalMediaGallery.exe**. Windows may show a trust prompt for an unsigned executable. |
| Linux x64 | Extract the tar.gz, then run `./LocalMediaGallery` from the extracted folder in a desktop session. A supported browser must be on the executable search path. |
| macOS Apple Silicon | In Finder, double-click the tar.gz and open **LocalMediaGallery.app** from the extracted folder. Install a supported browser in **Applications**. This candidate has no Developer ID signature or notarization, so macOS may block first launch. |

Place the executable or Mac app alongside the media, or choose **Open folder**
in the toolbar. **Folder path** accepts a path directly if the native picker
is unavailable.

Use grid, tiled, or list view. Search file and folder names, choose a subtree,
or filter for photos, videos, or favorites. Open an item to view it, use the
arrow keys to move between items, and press Escape to return. **Refresh**
discovers additions and removals.

Gallery indexes, favorites, and presentation preferences are kept in a
private per-device profile. You can move or share the media folder and
rediscover it on another computer. Select **Settings → Quit Local Media
Gallery** to stop the local host. Closing the app window also allows the
host to stop after sustained inactivity.

`BUILD.json` identifies the exact source and executable digest. The
adjacent SHA-256 file covers the archive.

## Maintainer commands

Run `npm ci` and `node apps/portable/build.mjs native` on the target host
to build its archive. The build uses Go 1.26.11 and the host's tar tool.
After installing Playwright Chromium, run `node apps/portable/qualify.mjs`
on the target host for the extracted-archive smoke test.
