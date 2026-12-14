# admin

This module is the core of the admin, and the module that the other seven build on. It holds the shell, the `@silverstripe/admin` exports, the shared components and the lib helpers. It is part of the Silverstripe CMS 7 admin rebuild: React over a REST JSON API, in strict TypeScript.

## Where the new code lives

`client/src/**/*.ts(x)`; PHP in `code/` with tests in `tests/php/`; Vitest tests in `client/src/**/tests/*.test.ts(x)`.

## Old code that remains

keep 33, port 68, rewrite 82, delete 75 (258 files in all). The folders are `client/src/boot`, `components`, `containers`, `hooks`, `legacy`, `lib` and `state`; the SCSS in `styles` is outside the counts. `keep` files are converted to strict TypeScript in E0f. Epics for the rest: port E2 15, E3 14, E4 27, E5 11, E6 1; rewrite E2 21, E3 2, E4 42, E5 12, E6 5; delete E2 67, E4 1, E5 6, E6 1. Jest tests of converted files stay until E0f deletes them. `client/src/i18n.js` stays JavaScript.

## Skills

Load the `js` skill before editing TypeScript or JavaScript, the `css` skill before editing styles, and the `php` and `phpunit` skills for PHP.

## Commands

Run commands as the root `CLAUDE.md` gives them; start with `node jig/bin/gate.mjs fast`.
