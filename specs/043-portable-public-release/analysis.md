# S043 acceptance mapping

| Requirement | Implementation and verification |
| --- | --- |
| R1 | T002, T004, T005 and T006 qualify the merged source, publish two target packages and verify public bytes. |
| R2 | T001 and T002 align the compiled version, archive manifest and platform allowlist. |
| R3 | T003 documents the shipped gallery and aligns the matching schema and site. |
| R4 | T004 qualifies the portable viewer, repository and site off the workstation. |
| R5 | T005 and T006 publish short notes and verify the release, downloads and docs. |

The critical ordering dependency is the release site projection. It must use
the published asset metadata. A candidate site check can use controlled input
to verify the portable download rows before publication. The final site uses
verified GitHub release data and is checked after deployment.
