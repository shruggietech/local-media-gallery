# Configuration and state

## Saved settings

The viewer saves presentation choices and favorites for each resolved gallery root on the current device. Search text, highlighted sidebar folder, and the open viewer item belong to the current window.

| Setting | Default |
| --- | --- |
| View | Tiled |
| Grid thumbnail size | 220 px |
| Tiled maximum columns | Auto |
| List row size | 56 px |
| Sort | Name, ascending |
| Display animated images | On |
| Animate thumbnails on hover only | Off |
| Media filter | All media |
| Theme | System |
| Show file names on cards | Off |
| Grid image fit | Fill tile |
| Stretch to fill | On |
| Repeat videos under 60 seconds | On |

Open **Settings** at the right end of the toolbar for theme, filename
labels, image sizing, animation, and short video repeat. The dialog stays
centered and its contents scroll in short windows. Close it with the **X**,
Escape, or a click outside. The red **Quit** button stays at the bottom.
View size, sort, and media filter remain available directly from the toolbar.
Existing galleries keep their saved view choice.

## Profile locations

| Platform | Base folder |
| --- | --- |
| Windows | `%APPDATA%\local-media-gallery-portable` |
| Linux | `$XDG_CONFIG_HOME/local-media-gallery-portable`, or `~/.config/local-media-gallery-portable` when `XDG_CONFIG_HOME` is unset |

The base folder contains the dedicated browser profile and per-gallery SQLite databases. A database retains full-folder discovery results, favorites, and settings. The browser creates its own data within the dedicated profile.

The app can scan a read-only media folder when the user profile remains writable. Moving the media to another resolved path opens a separate saved gallery. Media that moves or is renamed within the gallery receives a new relative-path identity, so its star may need to be set again.

To discard saved application state, quit the gallery and remove its private profile. This deletes the cached indexes, gallery preferences, and favorites for that device. Consider moving the profile aside first if you may need it again.
