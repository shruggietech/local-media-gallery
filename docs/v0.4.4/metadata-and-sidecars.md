# Metadata and sidecars

## What the viewer shows

The viewer's **Details** panel shows the path relative to the gallery root, filename extension, byte size, and modification time. Image dimensions and video duration depend on what the browser can decode. The List view shows available file facts while you browse.

Size and modification time come from the filesystem scan. Dimensions and duration come from the browser's preview or viewer. If the file changes, refresh the gallery and open it again to update those observations.

## Legacy file sidecars

When you open **Details**, the viewer looks beside the selected media file
for a legacy file sidecar. For `renamed.jpg`, the sidecar is
`renamed.jpg_meta.json`. A valid sidecar adds **Original filename** from
its `Name` field. Expand **Advanced** to read the complete `Metadata`
entries with `Source` set to `ExifTool` as syntax-highlighted JSON.
Long lines scroll horizontally within the JSON block.

If the sidecar contains no ExifTool records, Details shows just the original
filename alongside the usual file facts. Missing or invalid sidecars leave
the usual file facts available. The viewer accepts UTF-8 sidecars up to
16 MiB and reads both files in place.

The viewer's private preference and favorites records are separate from media files. [Configuration and state](configuration-and-state.md)
