# Testing and deployment

## Quality bar
- TypeScript strict, ESLint + Prettier, no console errors in production build.
- Unit tests for window manager and FS operations; smoke test that app boots and opens each app.
- Manual pass: keyboard-only navigation, reload persistence, mobile viewport, reduced motion.

## Deployment
- Vercel or Netlify free tier, SPA fallback routing, PWA manifest in v5.
- Environment: no secrets required for v1-v3. Never commit API keys.

## Release checklist per version
- Acceptance criteria in roadmap verified.
- README updated with run/deploy commands and version status.
- Changelog entry.
- Demo link tested on low-end device profile.
