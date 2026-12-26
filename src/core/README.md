# src/core

Trip rules and calculations as plain TypeScript, so a later Expo app can reuse them.

ESLint blocks these here:

- React and Next.js imports
- Imports from the rest of `src`
- Dynamic `import()`
- Browser globals and `globalThis`, including names Node shares such as `localStorage`, `fetch`, `crypto`, `console` and `setTimeout`

Pass anything environment-specific, such as ID generation, in as an argument. If a global is truly needed, add it to `CORE_ALLOWED_GLOBALS` in `eslint.config.mjs` with a reason.
