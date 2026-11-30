# S045 implementation plan

## Summary

Use the existing portable viewer, gallery settings API, and hosted qualification. Keep the active dialog mounted across item changes and keep the stage separate from the footer. Verify the five linked issues and short-video repeat in one extracted-gallery campaign.

## Technical context

The React viewer runs inside the installed Chromium app window and receives gallery media and settings from the Go host. SQLite stores per-root settings. The existing GitHub matrix runs extracted application and browser checks on Ubuntu and package qualification on Windows. The project workstation is not a native test target for this slice.

## Constitution check

- Owner-directed scope: the five approved issues and short-video repeat each have a direct acceptance check.
- Proportional implementation: use the existing modal, settings store, native video element, relative media path and hosted smoke runner.
- Integrity and interface: keep the brand's components and tokens, UTF-8 without BOM, LF, and published v0.4.1 docs and schema pinned. Record user-visible changes in the unreleased changelog for the next documentation version.
- Verification: preserve all existing repository, site and portable checks. Test through the extracted app and retain the existing qualification budget, integrity checks, and runtime evidence boundary.
- Publication: one authorized feature branch and pull request. The owner reviews and merges after CI and at most two external review rounds.

## Design decisions

1. Keep the filename in the header, a scrollable media/Details area in the center, and grouped navigation, video seek and viewer actions in the footer. Keep markup in visual order.
2. Pass the per-gallery `stretchToFill` boolean through the existing configuration route. A missing value uses true and a saved false remains false. Set the fresh default view to Tiled and preserve stored views.
3. Size media against the current stage and preserve natural proportions. Use bounded per-item wheel steps on still images, animated images and videos inside an exact `_loops` directory. Oversized zoomed media can scroll within the stage. Use normal video playback controls and keep the media element mounted during zoom. Clear the zoom when the item changes.
4. Use the existing native video element for seeking. Enable the two footer actions on seekable videos with a known finite duration. The handlers adjust the current time by ten seconds within the clip bounds.
5. Persist `repeatShortVideos` through the same configuration route, defaulting to true. Set the native loop flag only for a known positive duration below 60 seconds. Seek stays subject to the native end-of-playback behavior when repeat is on.
6. Reuse the hosted synthetic gallery. Add a small clip longer than 20 seconds, a multiframe image and an oversized image for sizing, seek and wheel assertions. Verify repeat with a short clip and a 60-second clip. Keep the existing short desktop-launch fixture. Test explicit saved settings and image layout in a fresh profile and on reopen.

## Delivery and verification

Run analysis before implementation. Ship one PR referencing #141, #142, #143, #145 and #147. Keep baseline repository checks, Go tests, static export, Ubuntu extracted app/desktop check, website check, and Windows extraction. Inspect the PR's exact-head checks, each review thread, and any review acknowledgments before the owner handoff.
