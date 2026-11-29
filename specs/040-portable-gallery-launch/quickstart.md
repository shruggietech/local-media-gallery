# Verification

1. Run `npm run check`, `npm test` and `npm run check:docs`.
2. Run `node apps/portable/qualify.mjs windows-x64` on Windows. Check the
   archive and executable digests, Explorer shell extraction, and smoke receipt.
3. Inside an isolated Windows desktop, Extract All on the exact ZIP, then
   double-click `LocalMediaGallery.exe` in the extracted folder. Confirm the
   default browser renders a nested test image, plays and seeks the fixture MP4,
   and can change folders and refresh. Select Quit, wait for the host to exit,
   and double-click the executable again while the browser remains open.
