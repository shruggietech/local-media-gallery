# S052 Implementation plan

1. Generate a Windows version resource from the portable build's existing
   identity inputs. Stage a deterministic AMD64 COFF object for the Windows
   link. This keeps the Windows GUI build and CGO-free cross-build and
   avoids a new resource compiler in CI.
2. Inspect the extracted ZIP in Windows qualification. Read the version
   resource and verify the CLI on the same binary, then use the hosted
   desktop to check File Explorer Details, tooltip behavior and normal
   launch. Capture observations and screenshots.
3. Qualify the Linux archive on Ubuntu 24.04. Read the existing CLI
   identity and use the stock GNOME Files Properties dialog to check for
   native metadata. A separate launcher would change the packaging
   contract, so the feasibility check targets the shipped ELF.
4. Prepare v0.4.4 by updating the version sources, changelog, versioned
   documentation and schema snapshot. Preserve the prior snapshots and
   let the verified release workflow elect the public version after merge.
5. Run repository qualification and the platform checks on GitHub.
   Address findings within two review rounds and hand the PR to the owner.
   Once the owner merges, publish and read back the new release and docs
   using the established workflow.

## Decisions

Windows resource language identifies the embedded English metadata.
Explorer Details is the required surface for all populated file fields.
Hover coverage records what the native shell chooses to show.

The version bump is prepared in the PR to qualify the same version intended
for public release. Publication waits for the owner-reviewed squash commit.
