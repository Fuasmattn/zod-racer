---
id: t1-launch-check
tier: 1
topic: first-steps
title: A name that fits on the hull
targetType: type Answer = string
api:
  - z.string
  - z.string().min
  - z.string().max
docs:
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

Race registration is open. A pilot's username goes on the roster and gets
painted on the hull, so it must be a string of 3 to 20 characters — both
limits included. One schema, all three rules.

## Accepts

- Any string from 3 to 20 characters.
- Exactly 3 characters, exactly 20 characters — the limits themselves fit.

## Rejects

- Strings shorter than 3 or longer than 20 characters, including the empty string.
- Anything that is not a string — numbers, null, undefined.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'zod_racer', expect: 'valid' },
  { input: 'ace', expect: 'valid', description: 'exactly 3 — the floor fits' },
  { input: 'the-fastest-schema20', expect: 'valid', description: 'exactly 20 — the ceiling fits' },
  { input: 'ab', expect: 'invalid', description: 'one short of the floor' },
  { input: 'this-name-will-not-fit-on-any-hull', expect: 'invalid' },
  { input: '', expect: 'invalid' },
  { input: 42, expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Everything here is gear you already own: the kind of value, a floor, a ceiling — stacked into one schema.
2. Start from the string schema and chain both length checks onto it; each takes a count of characters.
3. z.string().min(3).max(20)

## Solution

```ts
import { z } from "zod"

export const schema = z.string().min(3).max(20)
```
