---
id: t1-percent
tier: 1
topic: numbers
title: A progress bar that stays honest
targetType: type Answer = number
api:
  - z.int
  - z.int().gte
  - z.int().lte
docs:
  - label: Integers
    url: https://zod.dev/api#integers
  - label: Numbers
    url: https://zod.dev/api#numbers
---

## Brief

Download progress as a percentage. The UI shows whole percent, nothing finer,
and a bar at 101% has embarrassed the team once already. Empty and done are
both real states, so both ends of the range are in.

## Accepts

- Any whole number from 0 to 100.
- 0 and 100 themselves — not started and finished are valid states.

## Rejects

- Anything above 100 or below 0.
- Fractional percentages — the UI only renders whole ones.
- Anything that is not a number, including numeric strings.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 50, expect: 'valid' },
  { input: 0, expect: 'valid', description: 'not started is a valid state' },
  { input: 100, expect: 'valid', description: 'so is done' },
  { input: 101, expect: 'invalid', description: 'the bar has been burned before' },
  { input: -1, expect: 'invalid' },
  { input: 99.5, expect: 'invalid', description: 'whole percent only' },
  { input: '50', expect: 'invalid' },
]
```

## Hints

1. Two rules stacked on one value: it must be whole, and it must sit inside a range that includes both ends.
2. Start from the integer schema you met on day 19, then chain the inclusive comparison pair from day 21 onto it.
3. z.int().gte(0).lte(100)

## Solution

```ts
import { z } from "zod"

export const schema = z.int().gte(0).lte(100)
```
