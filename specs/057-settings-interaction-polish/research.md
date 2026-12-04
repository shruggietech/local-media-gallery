# S057 source decisions

- **Settings composition.** The released Settings drawer and trailing
  close control are implementation details from #155. Use the approved
  centered modal, top-right close, and persistent footer in #174.
  Preserve native dialog semantics, focus management, preferences,
  and launch and quit paths. Scope this presentation to Settings so
  other dialogs keep their intended layout.
- **Text density.** The notice style sets a monospace face without a
  compact size, and raw JSON uses 0.75 rem. A shared smaller relative
  text size changes presentation while preserving user enlargement.
  Scope it to the reading regions and run the existing notice export,
  raw text integrity, and JSON scroll checks.
- **Pointer feedback.** The shipped style has individual hand cursor
  rules and shared disabled styling. Apply a consistent app-owned
  rule to enabled click targets. Retain the exceptions identified in
  the specification, especially image panning and native media.
- **Verification.** The packaged harness exercises Settings and
  sidecars on both browsers. The launch probes already exercise the
  real Quit path. Migrate their exact selectors and add assertions
  at the shared browser gate so the suite qualifies what ships.
