---
id: t1-explicitly-empty
tier: 1
topic: optionality
title: Empty on purpose
targetType: type Answer = string | null
note: null passes through as null — the output type is string | null, not string.
api:
  - z.string
  - z.string().min
  - z.string().nullable
docs:
  - label: Nullables
    url: https://zod.dev/api#nullables
  - label: Optionals
    url: https://zod.dev/api#optionals
---

## Brief

A middle-name column read from the database. A non-empty string means they
have one; null means somebody filled the row in and the answer was "none".
This database never says undefined — a missing value here is a bug upstream,
not a shrug, and must stay an error.

## Accepts

- A string of one character or more.
- null itself — a deliberate answer, passed through as null.

## Rejects

- undefined. Allowing null is not the same as allowing absence.
- The empty string. The column holds a name or null, never "".
- Anything else that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'Hopper', expect: 'valid', output: 'Hopper' },
  { input: null, expect: 'valid', output: null, description: 'null is an answer, not an absence' },
  { input: undefined, expect: 'invalid', description: 'this column can be null, never undefined' },
  { input: '', expect: 'invalid' },
  { input: 42, expect: 'invalid' },
  { input: false, expect: 'invalid' },
]
```

## Hints

1. Yesterday absence meant undefined. This database has a different word for nothing — and only that word is welcome.
2. The wrapper from yesterday has a sibling that admits null instead of undefined; the string rules underneath stay untouched.
3. z.string().min(1).nullable()

## Solution

```ts
import { z } from "zod"

export const schema = z.string().min(1).nullable()
```
