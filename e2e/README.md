# Pasaj E2E Tests (Cucumber + Playwright)

End-to-end BDD tests for the Pasaj platform covering the landing page,
authentication, the user dashboard (all pages), the admin panel, and the
backend API.

## Prerequisites

- Frontend running at `http://localhost:3000`
- Backend running at `http://localhost:3001/api`
  (the Docker dev stack: `docker compose up -d`)

## Install

```bash
cd e2e
pnpm install          # or: npm install
npx playwright install chromium
```

## Run

```bash
pnpm test                 # run everything (headless)
pnpm run test:headed      # watch it in a real browser
pnpm run test:smoke       # only @smoke scenarios
pnpm run test:ui          # only UI scenarios
pnpm run test:a11y        # only accessibility (axe-core) scenarios
pnpm run test:api         # only API scenarios
```

An HTML report is written to `reports/report.html`.

## Configuration

Override defaults with env vars:

| Variable            | Default                       |
| ------------------- | ----------------------------- |
| `E2E_BASE_URL`      | `http://localhost:3000`       |
| `E2E_API_URL`       | `http://localhost:3001/api`   |
| `HEADED`            | unset (headless)              |
| `SLOWMO`            | `0`                           |

## Structure

```
e2e/
  features/      # Gherkin .feature files (the specs)
  steps/         # Step definitions (TypeScript)
  support/       # World, hooks, config
  reports/       # Generated reports
```
