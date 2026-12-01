# S051 Consistency analysis

| Requirements | Tasks | Verification |
| --- | --- | --- |
| FR-001 | T001 | Exact public ZIP, single executable and both digests |
| FR-002, FR-003 | T001–T003 | Normal app-window launch, image pixels and network evidence |
| FR-004 | T002–T004 | Independent phase and restoration receipts |
| FR-005 | T004, T005 | GitHub checks, issue disposition evidence and review closure |

The normal portable executable and installed-browser behavior are the
qualification target. The historical MSI/WebView2 observation remains
preserved as independent evidence. This slice changes the test harness
without introducing a new product mode.
