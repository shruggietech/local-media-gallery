# S047 implementation plan

## Summary

Exercise known media fixtures in the extracted browser-based gallery. Use
the existing preferences and thumbnail queue to apply the same animation
setting to previews and the open viewer.

## Technical context and constitution

The portable Go host classifies media, grants current-gallery loopback
requests and stores per-gallery settings in SQLite. The installed browser
decodes media. The React gallery currently converts large images and videos
to small canvas previews. Qualification already launches Chrome on Ubuntu
and extracts and probes the Windows executable.

The slice preserves the same launch, package, media access and publication
contracts. Use governed form controls. Keep the v0.4.2 versioned documentation
and schema immutable and describe user changes in the unreleased changelog.
Run all product tests on GitHub. The owner authorized one PR and at most two
external review rounds, with an owner merge handoff.

## Design decisions

1. Use synthetic VP8 and VP9 WebM and still and animated WebP fixtures. Check
   gallery classification, byte-range delivery, decoded output, playback
   progression and seeking. Sample visible image pixels to establish motion.
   Run the same focused probe in the installed browser on both hosted targets.
   For a decoder failure, also probe that fixture directly in the same browser.
2. Add the saved boolean through the existing Go and React preference routes.
   A missing value uses the enabled default, while false remains false.
3. Use the browser's actual image frame metadata for animated candidates.
   Preserve the original source for moving images when enabled. Decode frame
   zero into a static image when disabled, retaining native output resolution
   in the viewer and sizing smaller thumbnails. Use the browser's default
   frame only when explicit frame decoding is unavailable. Guard decode
   results with asset identity, preferences and
   cancellation. Reuse the bounded thumbnail queue and keep viewer-size
   first frames out of the thumbnail cache.
   The second review added an active gallery budget for large previews. Use
   a viewport observer to grant up to four live sources and show bounded
   first frames in the other cards. Opening a viewer image can animate it
   with the setting enabled.
4. Reuse the fixture set to check gallery and viewer motion, a large preview,
   first-frame colors, a same-format still image, video, and saved behavior
   after reopening. Preserve the package and startup tests alongside the new
   Windows browser evidence.

## Delivery and verification

After Spec Kit analysis, implement, push and monitor the hosted Windows,
Ubuntu and site qualification. Address and resolve each review finding in
the authorized rounds. Report the original WebM report separately from the
known fixture evidence if the original file is unavailable.
