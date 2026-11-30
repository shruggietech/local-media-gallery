# Configuration and state

## Saved settings

The viewer saves presentation choices and favorites for each resolved gallery root on the current device. Search text, highlighted sidebar folder, and the open viewer item belong to the current window.

| Setting | Default |
| --- | --- |
| View | Grid |
| Grid thumbnail size | 220 px |
| Tiled maximum columns | Auto |
| List row size | 56 px |
| Sort | Name, ascending |
| Media filter | All media |
| Theme | System |
| Show file names on cards | Off |
| Grid image fit | Fill tile |

Open **Settings** to change the theme, toggle names on cards, or change the grid image fit. View size, sort, and media filter are available directly from the toolbar.

## Profile locations

| Platform | Base folder |
| --- | --- |
| Windows | `%APPDATA%\local-media-gallery-portable` |
| Linux | `$XDG_CONFIG_HOME/local-media-gallery-portable`, or `~/.config/local-media-gallery-portable` when `XDG_CONFIG_HOME` is unset |

The base folder contains the dedicated browser profile and per-gallery SQLite databases. A database retains discovered file information, favorites, and settings. The browser creates its own data within the dedicated profile.

The app can scan a read-only media folder when the user profile remains writable. Moving the media to another resolved path opens a separate saved gallery. Media that moves or is renamed within the gallery receives a new relative-path identity, so its star may need to be set again.

To discard saved application state, quit the gallery and remove its private profile. This deletes the cached indexes, gallery preferences, and favorites for that device. Consider moving the profile aside first if you may need it again.
