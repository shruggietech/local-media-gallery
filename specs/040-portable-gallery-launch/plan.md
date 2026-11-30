# S040 implementation plan

1. Keep the Go loopback host and embedded static gallery. Bind and initialize
   the host before passing its session URL to an installed browser in app
   mode. Keep a separate gallery browser profile and remove browser process
   supervision. The launcher has no ordinary browser fallback.
2. Preserve independent host shutdown through Quit, signals, and the existing
   idle fallback. Surface a Windows startup error to a user launching the
   console-free executable. Retain session checks and gallery file access.
   Remove both theme variants of the logo from the toolbar.
3. Build one Windows x64 ZIP and pass its exact path to the existing package
   and browser smoke. Use an isolated Windows desktop for Explorer extraction,
   ordinary double-click, visible browse, Quit, and repeated launch.

## Constitution check

Reuse the existing stack and gallery contracts. Keep historical published
documentation. Separate isolated Windows desktop proof, headless checks,
and publication. Run repository, documentation, and portable checks.
