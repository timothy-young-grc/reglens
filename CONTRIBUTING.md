# Contributing

This project values being right about what it claims over adding features, so most review comments will be about precision.

## Ground rules

- **No runtime dependencies.** Use the Node.js standard library. The Anthropic SDK stays an optional peer dependency.
- **Official sources only.** A new source needs the regulator's own URL, its host added to `OFFICIAL_HOSTS`, a `checked` record saying how and when it was confirmed, a fixture captured from the live feed, and a note in `docs/sources.md` on any quirks.
- **Evidence or nothing.** A classifier result must carry quotes that appear verbatim in the item. Tests enforce this.
- **References come from the table.** Change `src/taxonomy.js` (the docs page is generated from it), cite the section and page you checked, and say "relevant to", never "complies with".
- **Label before you look.** When adding items to `eval/labelled.json`, write the expected labels before running the classifier, and mark each item `public` or `synthetic`.
- **Synthetic data only** for anything that is not a public regulatory publication.

## Workflow

```sh
npm test          # all tests, offline
npm run build     # regenerate examples/ and the generated docs
git diff -- examples docs   # must be empty before you open a pull request
```

## Style

Plain JavaScript (CommonJS), 2-space indent, `"use strict"`. Every JavaScript file starts with `// SPDX-License-Identifier: Apache-2.0` (after the shebang, if any).

## License

By contributing you agree that your contribution is licensed under the Apache License 2.0, as section 5 of the license describes.

## Pull requests

Describe the problem, how you tested it, and what the change does **not** cover.
