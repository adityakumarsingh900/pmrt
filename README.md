# Itinerary Studio

Itinerary Studio turns trip planning into a visual drag-and-drop board that automatically builds a trip dashboard. The product rules, stack and build order are in [CLAUDE.md](CLAUDE.md).

## Setup

You need [nvm](https://github.com/nvm-sh/nvm) and [pnpm](https://pnpm.io/installation). Use Node 24: the tests do not support Node 25.

```bash
nvm install                            # installs and selects the Node version in .nvmrc
pnpm install
pnpm exec playwright install chromium  # browser for the end-to-end tests
pnpm dev
```

Then open <http://localhost:3000>. In a new terminal, run `nvm use` to select Node 24 again.

## Scripts

Run each one with `pnpm <script>`.

| Script | What it does |
| --- | --- |
| `dev` | Starts the development server |
| `build` | Creates a production build |
| `start` | Serves the production build (run `build` first) |
| `typecheck` | Generates the Next.js route types, then runs TypeScript |
| `lint` | Runs ESLint; warnings count as failures |
| `test` | Runs the unit tests once |
| `test:watch` | Runs the unit tests and reruns them on changes |
| `test:e2e` | Builds the app and runs the Playwright tests on port 3100 |
| `check` | Runs `typecheck`, `lint`, `test` and `test:e2e` in order |

## Component preview

With `pnpm dev` running, <http://localhost:3000/dev/components> shows the theme and the shared components. Normal builds leave the page out. `test:e2e` sets `COMPONENT_PREVIEW=1` to include it, so run `build` again before you deploy.

## Code boundary

`src/core` must stay free of React, Next.js and browser APIs, and ESLint enforces this: see [src/core/README.md](src/core/README.md).
