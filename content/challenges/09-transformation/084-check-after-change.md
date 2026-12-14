---
id: t3-check-after-change
tier: 3
topic: transformation
title: A count that arrives as text
targetType: type Answer = number
api:
  - z.string().transform
  - z.string().pipe
  - z.int
docs:
  - label: Pipes
    url: https://zod.dev/api#pipes
---

## Brief

A quantity arrives as a string. Converting it is not enough — the number you
produce must stand up to checks of its own: whole and greater than zero.

## Accepts

- A string that converts to a positive whole number; the number is what comes out.

## Rejects

- Text that does not convert to a number at all.
- A string naming zero, a negative, or a fraction.
- An actual number — the input is text.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '12', expect: 'valid', output: 12 },
  { input: '1', expect: 'valid', output: 1 },
  { input: '0', expect: 'invalid', description: 'converts to zero — not positive' },
  { input: '-3', expect: 'invalid' },
  { input: '2.5', expect: 'invalid', description: 'converts, but not to a whole number' },
  { input: 'twelve', expect: 'invalid', description: 'does not convert to a number at all' },
  { input: 12, expect: 'invalid', description: 'already a number — this gate takes text' },
]
```

## Hints

1. Two schemas in a row: one for what arrives, one for what you made of it.
2. .transform changes the value; .pipe feeds the result into a second schema that validates it.
3. z.string().transform(Number).pipe(z.int().positive())

## Solution

```ts
import { z } from "zod"

export const schema = z.string().transform(Number).pipe(z.int().positive())
```
