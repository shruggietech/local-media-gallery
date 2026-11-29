# Decisions

- Use the Windows URL association to open the installed browser. S039's
  watched app-mode process could exit before the browser reached the server.
  A bundled runtime would add another dependency to package and maintain.
- Retain loopback sessions and the existing gallery data model. The launch
  repair adds no persistent gallery state.
- Prefer Windows Sandbox so the existing workstation desktop stays free of
  gallery input. Retain exact package evidence independently of desktop results.
