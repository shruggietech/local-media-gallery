# Metadata and sidecars

## What the viewer shows

The viewer's **Details** panel shows the path relative to the gallery root, filename extension, byte size, and modification time. Image dimensions and video duration depend on what the browser can decode. The List view shows available file facts while you browse.

Size and modification time come from the filesystem scan. Dimensions and duration come from the browser's preview or viewer. If the file changes, refresh the gallery and open it again to update those observations.

## Adjacent JSON sidecars

When you open **Details**, the viewer looks beside the selected media file for supported JSON sidecars. For `photo.webp`, it tries each row in order.

| Schema | First | Second | Third | Fourth |
| --- | --- | --- | --- | --- |
| AI | `photo.AI.json` | `photo.webp_AI.json` | `photo.webp.AI.json` | `photo_AI.json` |
| MakeIndex | `photo.webp_meta.json` | `photo.meta.json` | `photo.webp.meta.json` | `photo_meta.json` |
| Nastia | `photo.webp_Nastia.json` | `photo.Nastia.json` | `photo.webp.Nastia.json` | `photo_Nastia.json` |

The first accepted sidecar for each schema gets its own collapsed section. Expand **AI**, **MakeIndex**, or **Nastia** to read the full JSON. Long lines scroll horizontally within the JSON block.

## MakeIndex details

A MakeIndex sidecar must describe a file (`IsDirectory` is `false`) and provide a nonempty `Name`. **Original filename** shows that value. **Advanced** shows the complete `Metadata` entries whose `Source` is `ExifTool`, when present.

If none of the four names contains a file that passes the current MakeIndex schema and file checks, the viewer also checks `photo.webp_meta.json` for the historical MakeIndex file format. A compatible historical file supplies **Original filename** and any **Advanced** ExifTool entries.

Missing or invalid sidecars leave the usual file facts available. The viewer reads originals and adjacent UTF-8 JSON in place, with a 16 MiB limit per sidecar.

The viewer's private preference and favorites records are separate from media files. [Configuration and state](configuration-and-state.md)
