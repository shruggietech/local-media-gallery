# S053 Tasks

- [x] T001 Embed and discover the bundled sidecar schemas.
- [x] T002 Validate adjacent JSON and extend the portable Details response.
- [x] T003 Render optional collapsed raw JSON sections in the viewer.
- [ ] T004 Verify schema discovery, declared filename order and fallback,
  file handling, and the viewer regression.
- [x] T005 File the separately requested viewer control issues.

The original sidecar implementation passed the local repository check and portable build, including the Go tests and TypeScript compilation. The browser regression has been added and parses successfully. Project-wide maintainer tests failed in the local Windows sandbox, and the packaged viewer regression awaits a suitable runner.
