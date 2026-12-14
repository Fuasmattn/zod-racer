---
id: t3-change-on-the-way
tier: 3
topic: transformation
title: The length, not the string
targetType: type Answer = number
api:
  - z.string().transform
docs:
  - label: Transforms
    url: https://zod.dev/api#transform
---

## Brief

A string goes in; what comes out is its length. Until now every schema
returned the value it was given — this one returns something new.

## Accepts

- Any string at all — and what comes out is a number, its length.
- The empty string; its length is 0.

## Rejects

- Anything that is not a string, including numbers and null.
- An array — it has a length too, but this gate takes strings.

## Starter

```ts
import { z } from "zod"

// The gate is right; what it hands back is not.
export const schema = z.string().transform((value) => value)
```

## Fixtures

```ts
const fixtures = [
  { input: 'racer', expect: 'valid', output: 5 },
  { input: '', expect: 'valid', output: 0, description: 'empty string, length zero' },
  { input: 'a b', expect: 'valid', output: 3, description: 'spaces count' },
  { input: 42, expect: 'invalid' },
  { input: null, expect: 'invalid' },
  { input: ['a', 'b'], expect: 'invalid', description: 'an array has a length, but the input must be a string' },
]
```

## Hints

1. Accepting the value is the easy half — a schema also decides what comes out the other side.
2. .transform takes the parsed value and returns whatever should replace it.
3. z.string().transform((value) => value.length)

## Solution

```ts
import { z } from "zod"

export const schema = z.string().transform((value) => value.length)
```
