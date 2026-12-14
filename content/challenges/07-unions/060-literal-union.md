---
id: t2-literal-union
tier: 2
topic: unions
title: Version one or version two
targetType: type Version = 1 | 2
api:
  - z.literal
docs:
  - label: Literals
    url: https://zod.dev/api#literals
note: No coercion — "1" the string is not 1 the number.
---

## Brief

An API payload carries a version field: the number 1 or the number 2. Not a
range, not anything numeric — two exact values, either of which will do.

## Accepts

- The number 1.
- The number 2.

## Rejects

- Any other number, including 0, 3 and 1.5.
- The string "1" — the version is a number, not text.
- null, undefined, and anything else that is not exactly 1 or 2.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 1, expect: 'valid' },
  { input: 2, expect: 'valid' },
  { input: 3, expect: 'invalid' },
  { input: 0, expect: 'invalid' },
  { input: 1.5, expect: 'invalid', description: 'between the two values is not one of them' },
  { input: '1', expect: 'invalid', description: 'the string, not the number' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. You pinned a schema to one exact value on day 4. This is the same idea with two values at once.
2. z.literal accepts an array of exact values — and unlike z.enum, it is not limited to strings, so numbers are fine.
3. z.literal([1, 2])

## Solution

```ts
import { z } from "zod"

export const schema = z.literal([1, 2])
```
