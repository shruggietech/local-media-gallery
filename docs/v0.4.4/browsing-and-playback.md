# Browsing and playback

## Find media

Use **Search media** to match parts of file and folder names. Search ignores case and requires all whitespace-separated terms to match the relative path. Select **Photos**, **Videos**, or **Favorites** from the media filter, or select a folder from the sidebar to focus on its contents and descendants.

Use **Sort by** to order results by name, modification date, file size, type, or folder path. The adjacent arrow reverses the sort direction. Select the star on an item to add or remove it from the current gallery's favorites.

## Choose a view

| View | Presentation | Size control |
| --- | --- | --- |
| Grid | Uniform tiles with a fill or fit option in **Settings** | Thumbnail size |
| Tiled | Aspect-aware tiles in adjustable columns | Maximum columns, or **Auto** |
| List | Compact rows with name, relative folder, and available file details | Row size |

The **Show file names on cards** setting applies to Grid and Tiled. List always shows names. [Configuration and state](configuration-and-state.md)

## Open an item

Select a tile or row to open the viewer. The controls sit below the media. Use **Previous** and **Next** to move within the current search, sort, and filter results. **Details** shows the path relative to the gallery, extension, size, modification time, and any available dimensions or video duration.

For media with a supported adjacent JSON sidecar, **Details** can also show the original filename and ExifTool data. [Metadata and sidecars](metadata-and-sidecars.md)

Images expand to fill the available space by default. Turn off **Stretch to fill** in **Settings** to keep small images at native size. Use the mouse wheel over the viewer to zoom images and videos in an `_loops` directory. Opening a different item resets the zoom.

The viewer requests playback on open, subject to the browser's autoplay policy. Use the on-screen **Back 10 seconds** and **Forward 10 seconds** buttons to seek, and the browser's video controls to start, pause, or adjust audio. Videos shorter than 60 seconds repeat by default. Turn off **Repeat videos under 60 seconds** in **Settings** to play them once.

| Shortcut | Action |
| --- | --- |
| Ctrl+/ | Focus the gallery search from outside a field or dialog |
| Escape in Search | Clear the search text |
| Escape in a viewer or folder dialog | Close the dialog when it is ready |
| Left or Right Arrow in the viewer | Move to the previous or next item unless the video element has focus |
| Tab / Shift+Tab | Move between active controls |

## Media format support

The viewer indexes known filename extensions. The installed browser determines which files it can decode and play. An indexed item can have a placeholder preview or show **Media unavailable** if the file changed, moved, or requires a decoder that the browser does not provide. [Image formats](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types) and [media containers](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Containers) describe those browser format differences.

| Media | Extensions considered for discovery |
| --- | --- |
| Images | `.jpg`, `.jpeg`, `.jfif`, `.png`, `.apng`, `.gif`, `.webp`, `.avif`, `.heic`, `.bmp`, `.tiff`, `.tif`, `.svg` |
| Videos | `.mp4`, `.m4v`, `.mov`, `.webm`, `.ogv`, `.mkv`, `.avi` |

Animated thumbnails play by default when at least half of the thumbnail is
visible. A thumbnail returns to its first frame when less of it is visible.
Choose **Animate thumbnails on hover only** in **Settings** to play thumbnails
under the pointer. Turn off **Display animated images** to keep thumbnails
on their first frame. Opening an animated image plays it in the viewer.

Release checks include VP8 and VP9 WebM playback and seeking, and still and animated WebP rendering. File extensions alone do not establish playback, especially when a video uses a different codec or profile. [Verification and compatibility](verification-and-compatibility.md)
