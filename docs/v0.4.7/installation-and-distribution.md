# Installation and distribution

Find your archive under **Start here** in the [documentation index](index.md)
or on the [GitHub release page for v0.4.7](https://github.com/shruggietech/local-media-gallery/releases/tag/v0.4.7).
The release's `SHA256SUMS.txt` lists the expected SHA-256 digest of each archive.

| Target | Archive | Browser prerequisite |
| --- | --- | --- |
| Windows x64 | `local-media-gallery-windows-x64-v0.4.7.zip` | Microsoft Edge, Google Chrome, Brave, or Chromium in a standard installation location |
| Linux x64 | `local-media-gallery-linux-x64-v0.4.7.tar.gz` | Google Chrome, Chromium, Microsoft Edge, or Brave on the executable search path in a desktop session. The Linux qualification target is Ubuntu 24.04 x64. |

macOS support ended with the move to the portable viewer. See the [compatibility guide](verification-and-compatibility.md) for the release boundary.

## Windows

1. In File Explorer, right-click the ZIP and choose **Extract All**. The archive contains one file, **LocalMediaGallery.exe**.
2. Open the extracted directory and double-click **LocalMediaGallery.exe**.
3. Open a folder from the toolbar to browse your media. **Browse…** fills the folder field with a selection from Windows. You can also type or paste the folder path and choose **Open**.

Windows may display an unsigned application warning. Use the official release and compare the archive's SHA-256 digest before deciding whether to run the executable. PowerShell can calculate it with `Get-FileHash -Algorithm SHA256 .\local-media-gallery-windows-x64-v0.4.7.zip`.

## Linux

The tarball contains one executable, **LocalMediaGallery**.

1. Extract the downloaded tarball using your archive manager or with `tar -xzf local-media-gallery-linux-x64-v0.4.7.tar.gz` in an empty working directory.
2. From the extracted directory in a desktop session, run `./LocalMediaGallery`.
3. Choose **Open folder**, enter a folder path, then choose **Open**. The **Browse…** button can open a chooser if Zenity or KDialog is installed.

Use `sha256sum -c SHA256SUMS.txt --ignore-missing` in the download directory or calculate the digest of your tarball individually and compare it with the matching line in `SHA256SUMS.txt`.

## Identify the executable

On Windows, right-click the extracted `LocalMediaGallery.exe`, choose
**Properties**, and open **Details** to see its file description, product
name, copyright, and release version. The hover tooltip can show a subset
of these fields depending on File Explorer settings.

On Ubuntu, run `./LocalMediaGallery --version` in a terminal from the
extracted directory to read the version and build identity.

## First launch and license notices

If the executable is beside your media, it opens that directory and [uses standard media subfolders when available](gallery-lifecycle.md#open-a-folder). Use **Open folder** to browse a different folder or the whole directory. To read the compact license text offline, open **License notices** in
**Settings**. Select **Save notices** for a text copy.

## Update or remove the application

To update, quit the existing gallery and extract the new archive to a new directory. Open the updated executable and select your media folder again. The viewer uses the selected folder's resolved path to find the saved preferences on that device. [Configuration and state](configuration-and-state.md)

To remove the portable application, quit it and delete its extracted application files. If you placed it among your media, retain the media and remove only the files that came from the archive. The app's private profile is separate from both the executable and your media. [Profile locations](configuration-and-state.md#profile-locations)
