# S043 implementation plan

1. Start from the S042 viewer, retain its installed-browser and private
   profile design, remove the macOS portable target, and align app and package
   identity at v0.4.0.
2. Update the release download/site contracts and versioned documentation
   against the product. Retain historical snapshots and add a canonical
   portable release record.
3. Run hosted candidate checks. Squash-merge the reviewed branch and build
   the release from main in the two supported hosted environments.
4. Publish the exact packages and metadata, deploy the documentation site,
   and read back the public downloads and documentation.

The version increment follows the established minor releases for visible
product changes in the pre-1.0 series. The public announcement and main
delivery are authorized by the owner. The platform retirement applies to
current product support and qualification. Past release evidence remains
reproducible by its original tags and commits.
