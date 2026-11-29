# Local Media Gallery portable candidate

Browse local photos and videos in a folder and its subfolders on Windows x64.
In File Explorer, use **Extract All** on the ZIP, then double-click
**LocalMediaGallery.exe**. The gallery opens in a dedicated app window using
your installed Microsoft Edge, Google Chrome, Brave, or Chromium and works
locally. The browser determines which formats it can display or play.

Place the executable alongside the media or select **Open folder** in the toolbar.
**Folder path** accepts a path if you prefer to enter it directly. Windows may show
its normal trust prompt for an unsigned executable.

Use grid, tiled, or list view. Search file and folder names, choose a subtree, or filter for photos, videos, or favorites. Open an item to view it, use the arrow keys to move between items, and press Escape to return. **Refresh** discovers additions and removals. The local browser determines which formats and codecs play.

Gallery indexes, favorites, and presentation preferences are kept in a private
per-device profile. You can move or share the media folder and rediscover it on
another computer. Select **Settings → Quit Local Media Gallery** to stop the local
host. Closing the app window also allows the host to stop after sustained
inactivity.

`BUILD.json` identifies the exact source and executable digest. The adjacent SHA-256 file covers the archive.

## Maintainer commands

On Windows, run `npm ci` and `node apps/portable/build.mjs windows-x64` to
build the ZIP. The build uses Go 1.26.11 and Windows tar. After installing
Playwright Chromium, run `node apps/portable/qualify.mjs windows-x64` for the
extracted-archive smoke test.
