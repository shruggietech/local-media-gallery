# Gallery lifecycle

## Open a folder

On ordinary launch the viewer opens the directory containing the executable. You can keep your application files in a separate directory and use **Open folder** to point the viewer at your media. The same button lets you switch to another location without restarting the application.

The host resolves the folder and scans regular media files recursively. Discovery skips names beginning with a dot, symbolic links, and Windows reparse-point entries. The sidebar shows folders represented by indexed items and their ancestors. Choosing a sidebar folder narrows the displayed items to its subtree while keeping the current gallery root.

## Refresh after changes

Select **Refresh** after adding, removing, renaming, or changing files in an open gallery. Opening a folder also initiates a scan. If a saved index is available, it can appear while the new scan runs. A completed scan replaces the index as a unit. On a scan error, the previous completed index remains available. A first scan that fails can show the entries discovered before the error.

A listed file can become unavailable while its folder is open. Refresh to bring the list into line with the current folder, then reopen the item.

## Move a gallery or end your session

To move a gallery, first switch to another folder or choose **Settings**, then **Quit Local Media Gallery**. Move the media with your normal file manager and open its new location. The viewer discovers the files again. Favorites and presentation settings are keyed to the gallery's resolved path, so moving it can start a separate local profile.

**Quit Local Media Gallery** asks the local host to stop and closes the gallery window when the browser allows it. If you close the window directly, the host ends the ordinary session after roughly two minutes without a heartbeat. [Architecture](architecture.md)
