---
id: t3-query-params
tier: 3
topic: transformation
title: Everything in a URL is a string
targetType: type Answer = { q: string; page: number; debug: boolean }
api:
  - z.object
  - z.coerce.number
  - z.number().pipe
  - z.int
  - z.stringbool
  - z.number().default
docs:
  - label: Coercion
    url: https://zod.dev/api#coercion
  - label: Pipes
    url: https://zod.dev/api#pipes
  - label: Stringbool
    url: https://zod.dev/api#stringbool
  - label: Defaults
    url: https://zod.dev/api#defaults
---

## Brief

A search endpoint receives its query parameters as an object of strings — a
URL can carry nothing else. Produce the typed version: a search term with
something in it, a page that must be a positive whole number and defaults to
1, and a debug flag written like an env var that defaults to false.

## Accepts

- An object with a non-empty q.
- page as text naming a positive whole number, converted to that number; absent means 1.
- debug in env-var spelling — yes, no, 1, 0, true, false — converted to a boolean; absent means false.

## Rejects

- A missing or empty q.
- A page of zero, a negative, a fraction, or text that is no number at all.
- A debug value outside the yes/no vocabulary.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { q: 'pods', page: '2', debug: 'yes' }, expect: 'valid', output: { q: 'pods', page: 2, debug: true }, description: 'everything arrives as text' },
  { input: { q: 'pods' }, expect: 'valid', output: { q: 'pods', page: 1, debug: false }, description: 'the defaults fill the gaps' },
  { input: { q: 'canyon', page: '10', debug: '0' }, expect: 'valid', output: { q: 'canyon', page: 10, debug: false } },
  { input: { q: '', page: '2' }, expect: 'invalid', description: 'an empty search term' },
  { input: { page: '2' }, expect: 'invalid', description: 'no q at all' },
  { input: { q: 'pods', page: '0' }, expect: 'invalid', description: 'pages start at one' },
  { input: { q: 'pods', page: 'two' }, expect: 'invalid' },
  { input: { q: 'pods', debug: 'maybe' }, expect: 'invalid', description: 'not a yes or a no' },
]
```

## Hints

1. Three fields, three little machines — one checks text, one converts text to a number and then judges it, one translates words into a boolean. Two of them have fallbacks.
2. Coerce the page then pipe it into an integer check; the flag is a stringbool; .default fills the missing keys.
3. z.object({ q: z.string().min(1), page: z.coerce.number().pipe(z.int().positive()).default(1), debug: z.stringbool().default(false) })

## Solution

```ts
import { z } from "zod"

export const schema = z.object({
  q: z.string().min(1),
  page: z.coerce.number().pipe(z.int().positive()).default(1),
  debug: z.stringbool().default(false),
})
```
