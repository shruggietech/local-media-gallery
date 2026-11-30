# S042 implementation plan

1. Build on the S041 candidate. Keep the installed-browser architecture and
   add the smallest macOS app bundle needed for Finder. Supply instructions
   for each actual target, including the unsigned macOS test status.
2. Reuse the portable workflow for one branch-scoped matrix. Produce the Windows
   archive on its hosted build worker. Run Linux desktop and package smoke,
   and record two Finder scenarios and package smoke on macOS. Pass the exact
   newly built archive to its checks. Use the existing timing budget and
   preserve diagnostic evidence when a check stops short.
3. Push the candidate branch for the requested GitHub tests. Monitor the
   exact revision and read back per-platform artifacts and receipts. Report
   the observed macOS trust outcome and remaining release prerequisites.

The slice leaves the formal release version and prior published releases in
place. Desktop actions and runtime tests run on the authorized hosted workers.
