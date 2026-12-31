# Contributing to GitWrap

Use Node.js 22.12 or newer. Fork the repository, create a focused branch and run `npm ci` followed by `npm run dev`.

- Keep API logic in `src/data`, presentation in React components and OAuth exclusively in `server/`.
- Add controlled fixtures for new data sources. Cover missing values, partial results and date boundaries.
- Keep the static build usable without authentication. Avoid credentials, personal data and generated files in commits.
- Check keyboard navigation, reduced motion, narrow screens and both light and dark themes for UI changes.

Run `npm test`, `npm run build` and `npm run test:browser` before submitting a pull request. Include reproduction steps, results and screenshots for visual changes. Contributions are licensed under MIT.
