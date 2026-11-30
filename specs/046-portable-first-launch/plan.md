# S046 implementation plan

## Summary

Reuse the existing portable build and ordinary extracted-app launcher check for
one executable-only Linux archive and automatic startup folder selection.

## Technical context

The Go host serves its embedded gallery and starts an installed browser.
Its gallery database contains settings, favorites and the latest complete
full-root inventory. GitHub runs an extracted-app smoke and X11 launch on
Ubuntu and Windows Compressed Folders qualification on Windows. The owner
authorized the feature branch and PR, GitHub-only testing, up to two bot
review rounds, and release publication after the owner merges.

## Constitution check

- Implement the two approved issues without changing explicit folder selection
  or the existing browser and archive prerequisites.
- Use the existing settings, favorites, case-sensitive relative asset IDs, and
  rooted file I/O. Keep the new scoped inventory in memory.
- Reuse external artifact receipts and the existing release workflow. Align the
  product, schema, and prospective documentation at v0.4.2. Preserve published
  snapshots and their release assets.
- Keep existing integrity, provenance, functional, and timing checks. Hosted
  results distinguish Windows startup from desktop behavior on Ubuntu.

## Design decisions

1. Archive the executable as one Linux root member with mode 0755. Validate
   the member inventory and mode and bind the archive, extracted executable,
   build identity and qualification reports. Keep notices embedded.
2. Resolve the implicit executable directory and enumerate its immediate child
   directories. Keep the selected root and relative asset paths. Filter the
   automatic scan to all matching subtrees when there are any. Use the
   full-root scan for explicit opens and automatic fallback. Avoid replay of
   an unrelated cached full-root index in a scoped launch.
3. Exercise the extracted Windows executable's launch scope using the existing
   loopback startup endpoint and an isolated profile on GitHub. Extend the
   Ubuntu headed launch fixture and retain its fallback and explicit-folder
   checks. Use an explicit folder for the general viewer smoke so it can
   continue exercising normal and loop video fixtures. Verify a real offline
   notice download as well as the text.
4. Keep review management and delivery in one PR. Close #144 on merge. Keep
   #140 open until the authorized release's public bytes and archive layout
   have been verified.

## Delivery and verification

Run the installed Spec Kit analysis before editing. Push the authorized branch,
follow GitHub qualification and reviews, and hand the green PR to the owner.
After the owner merges, require green main qualification, publish v0.4.2 with
the existing workflow, verify public download hashes and the Linux archive
layout, then close #140.
