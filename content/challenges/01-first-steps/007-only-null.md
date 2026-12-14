---
id: t1-only-null
tier: 1
topic: first-steps
title: Nothing, on purpose
targetType: type Answer = null
api:
  - z.null
docs:
  - label: Primitives
    url: https://zod.dev/api#primitives
---

## Brief

An API marks a cleared field by sending null — a deliberate nothing, written
down. null is a value like any other, and a schema can demand it.

## Accepts

- null, and only null.

## Rejects

- undefined — absence is not the same as a recorded nothing.
- The string "null" — the word, not the value.
- 0, the empty string and false — empty-ish is not null.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: null, expect: 'valid' },
  { input: undefined, expect: 'invalid', description: 'absent is not the same as deliberately nothing' },
  { input: 'null', expect: 'invalid', description: 'the word, not the value' },
  { input: 0, expect: 'invalid' },
  { input: '', expect: 'invalid' },
  { input: false, expect: 'invalid' },
]
```

## Hints

1. Exactly one value passes, and it is not a string, a number or a boolean — it is the written-down nothing.
2. Like the other primitives, null has a schema named after it.
3. z.null()

## Solution

```ts
import { z } from "zod"

export const schema = z.null()
```
