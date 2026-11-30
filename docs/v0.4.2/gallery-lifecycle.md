# Gallery lifecycle

## Open a folder

Launch the executable without a folder to browse media beside it. The viewer checks for these directories directly beside the executable: `_data`, `_media`, `_images`, `_photos`, `_loops`, `_reels`, `_shorts`, and `_videos`. If any of those directories exist, it scans all of their subfolders and leaves media elsewhere in the executable directory out of the results. An empty matching directory counts. The selection ignores regular files with those names. When there are no matching directories, the viewer scans the full executable directory.

You can keep the application in a separate location. Choose **Open folder** to scan an entire selected folder and its subfolders. An [explicit launch argument](interfaces-and-contracts.md#launcher) also opens an entire selected folder. The gallery skips names beginning with a dot, symbolic links, and Windows reparse-point entries. The sidebar shows folders represented by indexed items and their ancestors. Choosing a sidebar folder narrows the results to its subtree while keeping the current gallery root.

## Refresh after changes

Select **Refresh** after adding, removing, renaming, or changing files in an open gallery. Opening a folder also initiates a scan. **Refresh** keeps the folder scope selected at launch. Reopen the gallery to detect changes to the set of matching directories. When browsing an entire folder, a saved index can appear while the new scan runs. A completed scan replaces the visible index as a unit. If a refresh fails, the previous completed index for the session stays available. A first scan that fails can show the entries discovered before the error.

A listed file can become unavailable while its folder is open. Refresh to bring the list into line with the current folder, then reopen the item.

## Move a gallery or end your session

To move a gallery, first switch to another folder or choose **Settings**, then **Quit Local Media Gallery**. Move the media with your normal file manager and open its new location. The viewer discovers the files again. Favorites and presentation settings are keyed to the gallery's resolved path, so moving it can start a separate local profile.

**Quit Local Media Gallery** asks the local host to stop and closes the gallery window when the browser allows it. If you close the window directly, the host ends the ordinary session after roughly two minutes without a heartbeat. [Architecture](architecture.md)
