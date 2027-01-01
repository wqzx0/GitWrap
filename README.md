# GitWrap

GitWrap turns public GitHub activity into an interactive yearly recap. Built by [WQZX](https://github.com/wqzx0).

![GitWrap landing screen with an animated contribution ribbon and username search](docs/preview.png)

## Example recap

The [screenshot gallery](docs/recap.md) shows the profile, languages, projects, most starred repository and open-source activity.

![GitWrap summary card for wqzx0 showing public pull requests, issues and new repositories in 2026](docs/wqzx0-2026-summary.png)

## Features

- Keyboard, swipe and fullscreen presentation controls with reduced-motion support.
- Seven themes, including Arctic for light mode.
- Yearly repository creation, pull requests, merges and issues alongside current profile and project statistics.
- Optional GitHub sign-in for contribution calendars, streaks, commits and review activity.
- Customizable PNG and SVG cards with a live preview, individual metric switches and an option to hide personal details.

## Run locally

Use Node.js 22.12 or newer and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Public mode needs no API key or account. Enter a GitHub username and choose a year. Use the arrow keys to navigate or select a progress segment. **Export card** opens the preview. **Copy link** shares a public lookup containing the username and year. The recipient gets fresh results using their own access mode.

## Data and limitations

Public mode uses the [GitHub REST API](https://docs.github.com/en/rest) for the profile, paginated public repositories and issue search. GitWrap caches results in memory for five minutes and cancels abandoned requests. GitHub enforces [rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) and can return incomplete searches. The app marks unavailable metrics and skips slides with insufficient data.

- Annual searches use UTC dates. Pull requests and issues use creation dates. Merges use merge dates, including pull requests opened in earlier years.
- Repository creation counts cover public repositories still owned by the account. Rankings, followers, stars, forks and primary languages are current snapshots. Forks are excluded by default from project rankings. Language shares count repositories with a primary language using [GitHub Linguist colors](https://github.com/github-linguist/linguist/blob/main/lib/linguist/languages.yml).
- Public REST lacks a complete historical contribution calendar. GitWrap uses [GraphQL contribution collections](https://docs.github.com/en/graphql/reference/users) with the optional service. Streaks use consecutive calendar dates, and daily averages use returned days up to the current date. Repository activity covers commits, issues, pull requests and reviews, with up to 100 repositories per contribution type.
- Developer titles follow fixed rules shown on the personality slide. GitWrap uses the first matching rule and omits the slide when none applies.

## Optional authentication

The standalone Node service serves the build and handles OAuth on the same origin. Register a [GitHub OAuth App](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app) with the homepage `http://localhost:8787` and callback `http://localhost:8787/api/callback` for local use.

1. Copy `.env.example` to `.env` and fill in the client ID and secret. Keep this file private.
2. Run `npm run build` and then `node --env-file=.env server/index.mjs`.
3. Open the configured origin and select **About → Connect GitHub for contribution data**. The app requests public access without additional scopes.

See [SECURITY.md](SECURITY.md) for details on OAuth and session security.

## Privacy and license

GitWrap has no analytics. Public lookups contact GitHub directly and results remain in memory. Hiding personal information removes identity details from the exported card. Public links still identify the requested account. Review the preview before sharing.

See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute. GitWrap uses the [MIT license](LICENSE). Geist and Geist Mono are bundled through Fontsource under the SIL Open Font License. GitWrap is independent of GitHub.
