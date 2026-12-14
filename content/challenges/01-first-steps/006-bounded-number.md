---
id: t1-bounded-number
tier: 1
topic: first-steps
title: A dial that goes to eleven
targetType: type Answer = number
note: No coercion — "7" stays a string.
api:
  - z.number
  - z.number().min
  - z.number().max
docs:
  - label: Numbers
    url: https://zod.dev/api#numbers
---

## Brief

A volume dial runs from 0 to 11, both stops included. Accept any number on the
dial; reject anything past either stop.

## Accepts

- Any number from 0 to 11.
- The stops themselves — 0 and 11 are on the dial.
- Fractions — the dial turns smoothly, 7.5 is a position.

## Rejects

- Anything below 0 or above 11.
- NaN — not a position on any dial.
- Digits in quotes.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 0, expect: 'valid', description: 'the lower stop is on the dial' },
  { input: 7, expect: 'valid' },
  { input: 7.5, expect: 'valid', description: 'the dial turns smoothly' },
  { input: 11, expect: 'valid', description: 'this one goes to eleven' },
  { input: -0.5, expect: 'invalid' },
  { input: 11.5, expect: 'invalid', description: 'past the stop' },
  { input: NaN, expect: 'invalid' },
  { input: '7', expect: 'invalid', description: 'no coercion' },
]
```

## Hints

1. Three claims in one schema: it is a number, it has a floor, it has a ceiling.
2. The same floor and ceiling you put under a string's length chain onto a number schema, taking the bound itself.
3. z.number().min(0).max(11)

## Solution

```ts
import { z } from "zod"

export const schema = z.number().min(0).max(11)
```
