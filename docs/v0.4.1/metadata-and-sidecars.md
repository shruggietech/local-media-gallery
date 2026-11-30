# Metadata and sidecars

## What the viewer shows

The viewer's **Details** panel shows the path relative to the gallery root, filename extension, byte size, and modification time. Image dimensions and video duration depend on what the browser can decode. The List view shows available file facts while you browse.

Size and modification time come from the filesystem scan. Dimensions and duration come from the browser's preview or viewer. If the file changes, refresh the gallery and open it again to update those observations.

## Existing sidecars and embedded metadata

The portable viewer leaves JSON sidecars and embedded metadata alone. It displays its own file facts instead of the earlier Full and Lite editions' JSON sidecar inspector. Keep existing companion files with your media when they remain useful to other applications.

The viewer's private preference and favorites records are separate from media files. [Configuration and state](configuration-and-state.md)
