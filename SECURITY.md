# Security

Report vulnerabilities privately through [GitHub security advisories](https://github.com/wqzx0/GitWrap/security/advisories/new). Include reproduction steps, impact and the affected version. Remove credentials, tokens and personal data from reports.

The static client needs no secrets. Keep OAuth credentials in server-side environment variables and publish only `dist/` to static hosts. Use HTTPS for deployed OAuth and restrict the reverse proxy to the configured origin. Avoid logging callback query strings, cookies or authorization headers.

The optional service keeps GitHub tokens in memory for up to one hour. The browser receives an opaque HttpOnly session cookie. Signing out removes the local session. Revoke the grant in GitHub settings if you need to invalidate authorization at GitHub. If a secret is exposed, rotate it and restart the service.
