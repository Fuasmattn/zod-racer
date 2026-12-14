---
id: t2-all-required
tier: 2
topic: objects
title: No more maybes
targetType: type Answer = { title: string; body: string }
api:
  - z.object().required
  - z.string().min
docs:
  - label: Required
    url: https://zod.dev/api#required
  - label: Optionals
    url: https://zod.dev/api#optionals
---

## Brief

While a post is a draft, every field may be missing. The moment it is
published, nothing may be. The draft schema already exists — derive the
publish-time schema from it, undoing the optionality in one move.

## Accepts

- An object with both a non-empty title and a non-empty body.

## Rejects

- A missing title or body — drafts could omit them; published posts cannot.
- A field that is present but undefined. That was a maybe, and maybes are over.
- An empty title or body — the underlying rules still apply.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

const draft = z.object({
  title: z.string().min(1).optional(),
  body: z.string().min(1).optional(),
})

export const schema = draft
```

## Fixtures

```ts
const fixtures = [
  { input: { title: 'Zod 4 objects', body: 'They strip by default.' }, expect: 'valid' },
  { input: {}, expect: 'invalid', description: 'a draft, not a post' },
  { input: { title: 'Zod 4 objects' }, expect: 'invalid' },
  {
    input: { title: 'Zod 4 objects', body: undefined },
    expect: 'invalid',
    description: 'present-but-undefined no longer counts',
  },
  { input: { title: '', body: 'They strip by default.' }, expect: 'invalid' },
  { input: { title: 'Zod 4 objects', body: 7 }, expect: 'invalid' },
  { input: 'Zod 4 objects', expect: 'invalid' },
]
```

## Hints

1. This is day 45 run backwards: take a schema full of maybes and remove them all at once.
2. An object schema can hand you a copy with every field made non-optional — the inverse of partial.
3. draft.required()

## Solution

```ts
import { z } from "zod"

const draft = z.object({
  title: z.string().min(1).optional(),
  body: z.string().min(1).optional(),
})

export const schema = draft.required()
```
