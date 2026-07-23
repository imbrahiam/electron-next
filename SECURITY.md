# Security policy

Please report vulnerabilities privately through GitHub Security Advisories.
Do not open a public issue containing an exploit, real credentials, or user
data.

Include the affected version, reproduction steps, impact, and any known
mitigation. Only the latest minor release receives security fixes.

The Electron main process and Next.js server-side code are privileged. Changes
to preload IPC, Server Actions, Route Handlers, navigation policy, external URL
handling, authentication, uploads, or native modules require explicit input
validation and focused tests.
