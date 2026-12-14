---
id: t3-own-rule
tier: 3
topic: refinement
title: A rule with no method
targetType: type Answer = number
api:
  - z.int
  - z.int().refine
docs:
  - label: Refinements
    url: https://zod.dev/api#refine
---

## Brief

Accept a whole number that splits in two cleanly — an even number. No chainable check knows about evenness; the schema needs a rule you write yourself.

## Accepts

- Any even whole number.
- Zero — it splits into two zeros.
- Negative even numbers.

## Rejects

- Any odd number.
- A fraction — not a whole number at all.
- Anything that is not a number, including a string that looks even.

## Starter

```ts
import { z } from "zod"

// An even whole number. The type is done; the evenness is not.
export const schema = z.int()
```

## Fixtures

```ts
const fixtures = [
  { input: 2, expect: 'valid' },
  { input: 0, expect: 'valid', description: 'zero is even' },
  { input: -4, expect: 'valid', description: 'negatives can be even too' },
  { input: 3, expect: 'invalid' },
  { input: 2.5, expect: 'invalid', description: 'not a whole number' },
  { input: '2', expect: 'invalid', description: 'a string that looks even is still a string' },
]
```

## Hints

1. Zod checks the type; the evenness is a yes-or-no question only your own function can answer.
2. Chain .refine onto z.int() — it takes a predicate: return true to accept, false to reject.
3. z.int().refine((n) => n % 2 === 0)

## Solution

```ts
import { z } from "zod"

export const schema = z.int().refine((n) => n % 2 === 0)
```
