---
id: t1-maybe-there
tier: 1
topic: optionality
title: A nickname, or nothing
targetType: type Answer = string | undefined
note: Absence here means undefined. null is something else entirely — that is tomorrow's problem.
api:
  - z.string
  - z.string().min
  - z.string().optional
docs:
  - label: Optionals
    url: https://zod.dev/api#optionals
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

A nickname field. When one is given it has to be a real nickname, but plenty
of players never pick one and the value simply never arrives. The schema below
is right about present values — it just refuses to believe the value might be
missing. Loosen it without letting junk in.

## Accepts

- A string of one character or more, which passes through unchanged.
- undefined — the value was never supplied, and that is now fine.

## Rejects

- The empty string. Allowing absence does not excuse an empty name.
- null. That is a value, and not a string.
- Anything else that is not a string.

## Starter

```ts
import { z } from "zod"

// Fine for players who set a nickname — but most never do.
export const schema = z.string().min(1)
```

## Fixtures

```ts
const fixtures = [
  { input: 'ada', expect: 'valid', output: 'ada' },
  { input: undefined, expect: 'valid', output: undefined, description: 'never supplied — and that is fine now' },
  { input: '', expect: 'invalid', description: 'absent is allowed, empty is not' },
  { input: null, expect: 'invalid', description: 'null is a value, not an absence' },
  { input: 0, expect: 'invalid' },
]
```

## Hints

1. The schema is already right about every present value — it only needs to stop insisting that a value must be present.
2. There is a wrapper that lets undefined through and leaves every rule about present values exactly as it was.
3. z.string().min(1).optional()

## Solution

```ts
import { z } from "zod"

export const schema = z.string().min(1).optional()
```
