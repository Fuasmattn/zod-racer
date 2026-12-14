---
id: t1-step-size
tier: 1
topic: numbers
title: Amounts that land on five
targetType: type Answer = number
note: Older code spells this .step() — that name is deprecated in Zod 4.
api:
  - z.number().multipleOf
docs:
  - label: Numbers
    url: https://zod.dev/api#numbers
---

## Brief

Cash amounts, in cents. The smallest coin in the till is five cents, so every
amount the register can charge must land on a five-cent step — anything
between the steps cannot be paid.

## Accepts

- Any amount in cents that is evenly divisible by five.
- Zero — it lands on the grid too.

## Rejects

- Any amount between the five-cent steps, fractions included.
- Anything that is not a number.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 95, expect: 'valid' },
  { input: 120, expect: 'valid' },
  { input: 0, expect: 'valid', description: 'zero is divisible by five' },
  { input: 101, expect: 'invalid', description: 'no coin can make up the last cent' },
  { input: 7.5, expect: 'invalid' },
  { input: '95', expect: 'invalid' },
]
```

## Hints

1. This is not a range — 101 is rejected while 95 and 120 pass. The rule is about what the value divides into.
2. Zod can require a number to be an exact multiple of another; one check, the step size as its argument.
3. z.number().multipleOf(5)

## Solution

```ts
import { z } from "zod"

export const schema = z.number().multipleOf(5)
```
