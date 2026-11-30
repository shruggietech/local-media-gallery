# Feature specification: Media formats and animation

- **Slice**: S047
- **Branch**: `codex/s047-media-formats-and-animation`
- **Created**: 2026-11-30
- **Status**: Approved scope
- **Issues**: #149 and #139

## User scenarios and testing

### Story 1 · Open WebM videos and WebP images

A user browses a folder containing WebM videos and still and animated WebP
images. Known supported WebM clips appear as videos and play and seek in the
viewer. Still WebP renders its pixels. Animated WebP visibly changes frames.

**Independent test**: Extract the portable build on each hosted platform, open
identified VP8 and VP9 clips and both WebP variants, and observe a decoded
frame, advancing playback and successful seek. Check local content types and
byte-range responses. On failure, compare the same fixture played directly
in the same browser to isolate product behavior from codec support.

### Story 2 · Suppress moving images

A user opens Settings and turns off **Display animated images**. Each animated
image remains visible as its first frame in the gallery and viewer. The user can
turn motion on again and the same file animates. Stills, videos and their
required playback actions retain their behavior.

**Independent test**: Compare visibly distinct frames before and after a toggle
on a small image and an image large enough for thumbnail generation. Navigate to
the viewer, verify the first frame, repeat across a gallery reopen, and check a
same-format still image and video.

## Requirements

- **FR-001**: The packaged browser qualification exercises known VP8 and VP9
  WebM, still WebP, and animated WebP on hosted Windows and Ubuntu. Record the
  browser and fixture codec in the evidence.
- **FR-002**: Diagnose or fix any observed application-side WebM delivery,
  classification, or playback failure. Report the supported fixtures and any
  observed browser or codec dependency. The original report does not specify a
  sample or codec.
- **FR-003**: Persist **Display animated images** per gallery, default on for
  new and existing galleries without a saved setting.
- **FR-004**: Recognize real multi-frame images. Enabled images animate in the
  gallery and viewer, including large images that used static thumbnails.
  Disabled images use deterministic first-frame previews on both surfaces.
  The viewer retains the native resolution and thumbnails use their existing
  display-size bound. Up to four visible large previews animate at once.
  Additional large previews show the first frame until a slot is available.
- **FR-005**: Keep still image presentation, video player behavior, existing
  zoom and sizing, and the rooted authenticated media routes. Handle cancelled,
  replaced and failed decodes without showing motion in a disabled gallery.
- **FR-006**: Run package, startup, browser and website qualification on
  GitHub. Preserve the current portable package and release documentation
  contracts.

## Success criteria

- **SC-001**: Both hosted browsers classify, play and seek in the two WebM
  fixtures and render the still and animated WebP fixtures.
- **SC-002**: An enabled animation visibly advances on both surfaces, including
  a large preview. Disabled animations hold their distinct first-frame pixels,
  and an image wider than 4096 pixels retains its width in the viewer. Seven
  visible large previews share four live sources and retain first frames in
  the other three. An image can animate when opened from a frozen thumbnail.
- **SC-003**: The persisted false preference survives gallery reopening. Stills
  and videos remain usable with either setting.
- **SC-004**: The one PR passes hosted qualification and contains evidence of
  both code and security review completion or disposition within two rounds.

## Scope decisions

Use the installed browser and existing local media path. Qualification names
tested formats and codecs and makes no general browser decoding guarantee.
The shipped v0.4.2 guides and schemas remain snapshots of their release.
