# Security policy

## Reporting

Report vulnerabilities privately through [GitHub private vulnerability reporting](https://github.com/shruggietech/local-media-gallery/security/advisories/new). If that route is unavailable, use a private contact route listed on the [ShruggieTech website](https://shruggie.tech/).

Include the affected version or commit, operating system, browser version, impact, and a minimal reproduction. Keep credentials, session URLs, exploit details, and private media out of public issues. Maintainers coordinate fixes and disclosure.

## Supported versions

Current support covers the Windows x64 and Linux x64 portable builds of the [latest release](https://github.com/shruggietech/local-media-gallery/releases/latest). macOS support has ended. Prior releases remain available as historical downloads with their own documentation. Reports are welcome when they identify the affected version or commit.

## Media and session data

The gallery reads media in the selected folder and stores its index, preferences, and favorites in a private local profile. Its browser session communicates with a host on the same machine. Treat the launch URL as a private session credential. See the current [security and reliability guide](https://localmedia.gallery/docs/latest/security-and-reliability/) for local access and recovery behavior.
