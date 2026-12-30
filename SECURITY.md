# Security

RegLens fetches and parses content from public websites. Treat everything it reads as untrusted.

## Reporting a vulnerability

Please report suspected vulnerabilities privately through GitHub's "Report a vulnerability" (private security advisory) on this repository rather than in a public issue.

Of particular interest:
- feed content that makes the parser hang, exhaust memory, or read local files or the network;
- ways to make the fetcher contact a host outside the allow-list, including through redirects;
- digest HTML that runs script, loads a remote resource or links to a non-https URL;
- model output that gets an unverified quote or an invented reference into a digest.

## What RegLens does to limit risk

- Fetches only https URLs on an allow-list of official hosts, and rejects redirects off it.
- Caps response size and time, element count and nesting depth.
- Never expands XML DTDs or external entities.
- Renders HTML with a Content Security Policy of `default-src 'none'`, no scripts and https-only links.
- Passes feed text to the optional model as delimited data, verifies every quote it returns, and never lets it choose a reference.
- Reads API credentials only through the official SDK's default chain; nothing is written to disk.
