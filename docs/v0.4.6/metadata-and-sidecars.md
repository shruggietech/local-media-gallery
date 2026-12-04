# Metadata and sidecars

## What the viewer shows

The viewer's **Details** panel shows the path relative to the gallery root, filename extension, byte size, and modification time. Image dimensions and video duration depend on what the browser can decode. The List view shows available file facts while you browse.

Size and modification time come from the filesystem scan. Dimensions and duration come from the browser's preview or viewer. If the file changes, refresh the gallery and open it again to update those observations.

## Adjacent JSON sidecars

When you open **Details**, the viewer looks beside the selected media file for supported JSON sidecars. For `photo.webp`, it tries each row in order.

| Schema | First | Second | Third | Fourth |
| --- | --- | --- | --- | --- |
| AI | `photo.AI.json` | `photo.webp_AI.json` | `photo.webp.AI.json` | `photo_AI.json` |
| Meta | `photo.webp_meta.json` | `photo.meta.json` | `photo.webp.meta.json` | `photo_meta.json` |
| Nastia | `photo.webp_Nastia.json` | `photo.Nastia.json` | `photo.webp.Nastia.json` | `photo_Nastia.json` |

## Read or copy a sidecar

**Details** lists the first accepted sidecar for each schema under **Sidecar
files**. Choose its filename to open a dedicated dialog. The header shows
which file is open and stays visible while you scroll. Close with the **X**,
Escape, or a click outside. Keyboard focus returns to the filename button.

The reader formats and highlights JSON offline. Use the controls beside
objects and arrays to fold or expand them, and scroll horizontally to read
long lines. Choose **Show original** to see the source text. Very large or
complex files open as plain source text.

**Copy Path** copies the full path to the sidecar. **Copy Data** copies the
complete original text, even while the display is formatted or folded.

## File metadata details

A Meta sidecar must describe a file (`IsDirectory` is `false`) and provide a
nonempty `Name`. **Original filename** in **Details** shows that value.
When present, **Advanced ExifTool** in the sidecar dialog shows the complete
`Metadata` entries whose `Source` is `ExifTool`.

If none of the four names contains a file that passes the current Meta schema
and file checks, the viewer also checks `photo.webp_meta.json` for the
historical file metadata format. A compatible historical file opens in the
same dialog and supplies **Original filename** and any ExifTool entries.

Missing or invalid sidecars leave the usual file facts available. The viewer reads originals and adjacent UTF-8 JSON in place, with a 16 MiB limit per sidecar.

The viewer's private preference and favorites records are separate from media files. [Configuration and state](configuration-and-state.md)
