---
id: t2-all-optional
tier: 2
topic: objects
title: A patch changes only what it names
targetType: type Answer = { name?: string; bio?: string; city?: string }
note: Optional when absent, but never wrong when present — the field rules still apply.
api:
  - z.object().partial
  - z.string().min
docs:
  - label: Partial
    url: https://zod.dev/api#partial
  - label: Optionals
    url: https://zod.dev/api#optionals
---

## Brief

The profile schema requires everything. A PATCH request sends only the fields
it wants to change — any subset, even none. One schema should fall out of the
other without marking fields optional one by one.

## Accepts

- An empty object — a patch that changes nothing.
- Any subset of name, bio and city, each a non-empty string when present.
- All three at once.

## Rejects

- A present field that breaks its rule — optional does not mean unchecked.
- A present field of the wrong type.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

const profile = z.object({
  name: z.string().min(1),
  bio: z.string().min(1),
  city: z.string().min(1),
})

export const schema = profile
```

## Fixtures

```ts
const fixtures = [
  { input: {}, expect: 'valid', description: 'an empty patch changes nothing' },
  { input: { bio: 'Writes schemas.' }, expect: 'valid' },
  { input: { name: 'Ada', city: 'Ely' }, expect: 'valid' },
  { input: { name: 'Ada', bio: 'Writes schemas.', city: 'Ely' }, expect: 'valid' },
  { input: { name: '' }, expect: 'invalid', description: 'present means checked' },
  { input: { bio: 42 }, expect: 'invalid' },
  { input: 'Ada', expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Day 29's wrapper would work field by field — but there are three fields today and thirty tomorrow.
2. An object schema can hand you a copy of itself with every field made optional in one move.
3. profile.partial()

## Solution

```ts
import { z } from "zod"

const profile = z.object({
  name: z.string().min(1),
  bio: z.string().min(1),
  city: z.string().min(1),
})

export const schema = profile.partial()
```
