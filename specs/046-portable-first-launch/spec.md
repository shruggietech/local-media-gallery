# Feature Specification: Portable packaging and first launch

- **Slice**: S046
- **Branch**: `codex/s046-portable-first-launch`
- **Created**: 2026-11-30
- **Status**: Approved scope
- **Input**: Issues #140 and #144 and the owner's authorized post-merge release.

## User scenarios and testing

### Story 1 · Extract and run the Linux gallery

A Linux user extracts the portable download to get one executable. The executable runs with its existing browser prerequisite. The user can read and save the included license notices in Settings without network access.

**Independent test**: List the tarball, extract it, check its executable permissions and run it. In the running gallery, display and save the notice text with outbound requests blocked.

### Story 2 · Open media automatically from a portable folder

A user launches the gallery without choosing a folder. If recognized immediate child directories exist beside the executable, the gallery shows media from all of them recursively. If there are no matches, it scans the entire executable directory as before. A folder argument or a folder selected in the gallery opens that folder recursively.

**Independent test**: Use an extracted executable and a separate working directory. Launch with recognized folders and unrelated media present, launch with none, and open a folder explicitly. Repeat after a full-root scan has filled the existing index.

## Requirements

- **FR-001**: The Linux x64 tar.gz contains exactly one regular root member, `LocalMediaGallery`, with executable mode. The Windows ZIP retains its single-executable contract.
- **FR-002**: Keep the complete embedded license notices in Settings and retain the offline Save notices action. Place build identity and hashes in qualification and release records.
- **FR-003**: For automatic launch, recognize these immediate child directories of the executable directory: `_data`, `_media`, `_images`, `_photos`, `_loops`, `_reels`, `_shorts`, `_videos`. Recursively scan all matches as one gallery. A matching empty directory counts, a same-named regular file does not. Preserve the existing traversal rules around symbolic links.
- **FR-004**: With no matches, scan the entire executable directory recursively. Explicit folder arguments and in-app folder opens always use the selected root. A process working directory elsewhere does not change the automatic launch root.
- **FR-005**: Keep preferences and favorites associated with the resolved gallery directory. The scoped scan and full scan must neither show cached assets outside the selected scan scope nor overwrite each other's complete inventory. Refresh keeps the selected scope until the gallery is opened again.
- **FR-006**: Qualify the exact Windows and Linux candidate archives on GitHub and preserve the installed-browser app-mode and loopback session contracts. Keep public historical releases and documentation snapshots intact.
- **FR-007**: On the next authorized versioned release, publish the exact qualified packages and verify the public Linux tarball contents and digest. Align the current release's documentation with the packaged product.

## Success criteria

- **SC-001**: The extracted Linux archive has exactly one executable with the expected archive and binary digests. Its offline notice download contains the same full text shown in the gallery.
- **SC-002**: Fresh auto launches show media from multiple recognized subtrees and omit unrelated media. Test fallback when no recognized folders exist, a recognized directory containing no media, and an explicit path bypass.
- **SC-003**: Switching modes against one profile never surfaces a stale asset from the other scan scope. Saved settings and favorites are still available.
- **SC-004**: Hosted Ubuntu proves extracted app-mode startup. Hosted Windows proves the extracted EXE's folder-selection behavior. The published Linux archive matches the qualified one after the owner merges.

## Clarifications and boundaries

- Use the existing executable directory as the logical root. The current product stores presentation settings per gallery and has no remembered startup-folder selector. Explicit folder selection keeps its current meaning.
- The scoped launch inventory can be rebuilt in memory. Keep the existing full-root cache and avoid shared-cache changes for scoped launches.
- Prepare v0.4.2, including the previously merged S045 behavior. The owner's final review and merge precede release publication. Issue #140 requires public asset readback before closure. Issue #144 can close on merge.
