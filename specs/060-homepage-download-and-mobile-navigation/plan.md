# S060 implementation plan

1. Reuse the existing canonical release model. Move the chooser close to
   the hero, keep the availability fragment and direct anchors, and
   render the no-release fallback.
2. Make the hero copy specific and route visible onboarding actions to
   the elected documentation and supported task anchors.
3. Align the shared header DOM with its displayed order. Keep the native
   drawer and make narrow table scrolling discoverable and accessible.
4. Use the existing hosted site verifier for the no-release build and a
   second export backed by the validated public release. Run the full
   retained-version matrix once in candidate qualification. Keep the
   production workflow’s exact-source requirement.
5. Open the implementation PR, resolve findings within two review rounds,
   confirm hosted checks, and prepare the owner merge handoff.

## Constitution check

Changes stay within the approved public site scope. Product packages and
release records remain authoritative for downloads. Keep source and
historical links intact. Tests run on GitHub.
