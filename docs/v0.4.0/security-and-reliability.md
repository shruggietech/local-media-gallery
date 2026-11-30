# Security and reliability

## Local access

The gallery serves its interface and media on the same machine, through `127.0.0.1`. Its ordinary launcher opens a dedicated browser profile. The app uses a per-process token and session cookie to authorize the interface's gallery and media requests. The launcher URL grants local session access, so keep it private.

The host checks the loopback address and the request origin. Browser media reads are scoped to the active gallery and tied to the indexed file identity and revision. The host checks that a requested file is still the indexed regular file before delivering it. A stale window cannot use its old gallery generation to address the new gallery after switching folders.

## Original files and local state

Viewing opens originals for reading. The gallery stores its index, favorites, and preferences in the user's private configuration directory. The browser's profile is local to the device. Move or share the media directory itself when you want to browse those files elsewhere. [Configuration and state](configuration-and-state.md)

## Common problems

| What you see | What to do |
| --- | --- |
| The viewer cannot open a browser | Install a supported browser at its usual location, or put its executable on the search path on Linux. From a Linux terminal, check the launcher's message. |
| **Browse…** is unavailable | Type or paste the absolute media folder into **Folder path** and choose **Open**. |
| The file is missing, moved, or unavailable | Select **Refresh**, then try the item again. If the file is present, check whether the chosen browser can decode it. |
| A scan fails | Check that the folder and media are readable. Select **Refresh** after correcting the issue. The previous completed index is kept when available. |
| The gallery is no longer connected | Reopen the executable. An ordinary session ends after the window has stopped sending activity for about two minutes. |

The release archives are unsigned. Confirm the archive hash against the checksum published with the tagged release. [Installation and distribution](installation-and-distribution.md)
