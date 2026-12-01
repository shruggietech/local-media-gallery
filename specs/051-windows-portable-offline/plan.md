# S051 Implementation plan

1. Add a dedicated GitHub Windows campaign alongside normal qualification.
   Download the public v0.4.3 ZIP over HTTPS and verify its pinned release
   identity. Reuse Windows Compressed Folders extraction and place the same
   generated red fixture beside the exact executable for every launch.
2. Reuse the Explorer and UI Automation probe for one online control and two
   fresh portable launches while offline. Check the interactive desktop and
   attribute the dedicated browser window before sampling the opened image.
   Record phases, browser and executable identity, and the image evidence.
3. Reuse the existing hosted Windows firewall workflow. Capture restoration
   intent before mutation, preserve GitHub runner control and loopback, and
   verify active policy and actual failed external probes. Restore the prior
   state after the campaign and on workflow cleanup. Retain the primary
   failure and cleanup evidence separately.
4. Publish receipts as GitHub artifacts, including the archive digest, capture
   method, network status, launch counts and restoration. Verify normal CI
   and the campaign at the PR head, address up to two bot review rounds,
   and request the owner review and merge.

## Decision criteria

A passing campaign establishes the tested current portable scenario and
supports closing #123 as superseded. It cannot establish the cause of the
historical Full installer failure. If the hosted desktop or isolation
cannot exercise the scenario, retain that evidence and leave #123 open.
If image rendering fails after readiness, preserve an attributable portable
reproduction for targeted follow-up.
