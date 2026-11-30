# S049 Implementation plan

1. Fix #154 on its own. The viewer uses the original image source independent
   of gallery settings. Update packaged assertions for a static thumbnail
   and moving viewer before and after restart.
2. For #153, use one gallery preview eligibility rule across the shared card
   and list renderer. Observe the preview area within the gallery scroller
   and require at least half of that area visible. Pick the original for
   eligible motion and otherwise render the cached first frame. Keep the
   existing bounded decode queue and poster cache.
3. For #156, add an optional saved `animateThumbnailsOnHover` boolean that
   defaults to false. Keep `displayAnimatedImages` as the existing enabled
   preference. Off takes precedence and the hover choice remains saved.
   The shared eligibility rule adds mouse presence in hover mode.
4. Qualify the extracted archive on GitHub. Exercise actual visible frames
   in Edge on Windows and Chrome on Ubuntu, more than four small and large
   animations, the visibility boundary in both directions, hover exit and
   scrolling while hovered, setting persistence, and unchanged still and
   video behavior. Run the current site and repository checks there.
5. Push the implementation and open the official PR. Address findings within
   two external review rounds and hand the green PR to the owner for merge.

Record behavior in the Unreleased changelog. Preserve the already released
v0.4.3 documentation and schema snapshots.
