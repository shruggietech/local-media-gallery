# Decisions

- The first S040 receiver test opened the Windows default browser in a tab.
  The owner confirmed the gallery opened and required a dedicated app view.
  Use installed Chromium-based browser app mode and a private profile.
  S039 coupled shutdown to the spawned process. Keep those lifetimes independent.
- Retain loopback sessions and the existing gallery data model.
- Prefer Windows Sandbox so the existing workstation desktop stays free of
  gallery input. Retain exact package evidence independently of desktop results.
