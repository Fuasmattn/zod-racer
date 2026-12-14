# zod.racer()

[![Play](https://img.shields.io/badge/play-zod--racer.vercel.app-1d4e73)](https://zod-racer.vercel.app)
[![CI](https://github.com/Fuasmattn/zod-racer/actions/workflows/ci.yml/badge.svg)](https://github.com/Fuasmattn/zod-racer/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Fuasmattn/zod-racer/actions/workflows/codeql.yml/badge.svg)](https://github.com/Fuasmattn/zod-racer/actions/workflows/codeql.yml)
[![Zod](https://img.shields.io/github/package-json/dependency-version/Fuasmattn/zod-racer/zod?label=zod&color=1d4e73)](https://zod.dev)
[![Licence](https://img.shields.io/badge/licence-MIT-1d4e73)](LICENSE)

**Practice Zod by writing it.** A hundred challenges, one a day. Each one hands
you a brief and a set of fixtures, and asks for the schema that accepts exactly
the right things and rejects the rest.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/daily-dark.png">
  <img src="docs/daily-light.png" alt="A daily challenge: the brief and its accept and reject rules on the left, a Zod schema in the editor on the right, and the fixture ledger below reading five of six passed — the sixth explaining that an empty name should have been rejected.">
</picture>

Your schema is graded by the real Zod, against real fixtures, with a real
TypeScript compiler — all of it running in the browser. Nothing is sent
anywhere: there is no backend and no account, your code never leaves the
device, and once the page has loaded the whole game works offline.

## Quick start

Needs [Node](https://nodejs.org) 24 and pnpm 10 (`corepack enable` picks up the
pinned version).

```sh
pnpm install
pnpm dev
```

## Links

- [Play it](https://zod-racer.vercel.app)
- [The 100-day course](docs/curriculum.md) — what the challenges cover, and in what order
- [Authoring a challenge](docs/authoring.md) — the format, if you want to write one
- [Zod documentation](https://zod.dev) — the authority, here and everywhere

## Contributing

Issues and pull requests are welcome.

One thing worth knowing before you open either: **an AI model wrote the
challenge text and fixtures.** They were reviewed, and the test suite pins
every API they name to the installed Zod, but they are not always correct.
Where a fixture disagrees with Zod, Zod is right and the challenge is the bug —
[report it](https://github.com/Fuasmattn/zod-racer/issues/new) and it gets
fixed.

Challenges live in [`content/challenges/`](content/challenges) as Markdown, one
file each; [`docs/authoring.md`](docs/authoring.md) covers the format.

## Licence

[MIT](LICENSE). Covers the code and the challenge content alike.
