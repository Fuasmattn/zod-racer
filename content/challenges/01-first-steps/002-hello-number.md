---
id: t1-hello-number
tier: 1
topic: first-steps
title: A number that behaves like one
targetType: type Answer = number
note: No coercion — "42" is a number wearing quotes, which makes it a string.
api:
  - z.number
docs:
  - label: Numbers
    url: https://zod.dev/api#numbers
  - label: Primitives
    url: https://zod.dev/api#primitives
---

## Brief

Accept any ordinary number. JavaScript is willing to call NaN and Infinity
numbers; this gate is not.

## Accepts

- Whole numbers, fractions, negatives — any finite number.
- Zero.

## Rejects

- NaN and Infinity, even though typeof says "number".
- Digits in quotes — "42" is a string.
- Booleans, null and undefined.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 42, expect: 'valid' },
  { input: -3.5, expect: 'valid' },
  { input: 0, expect: 'valid' },
  { input: NaN, expect: 'invalid', description: 'typeof says number; the gate says no' },
  { input: Infinity, expect: 'invalid' },
  { input: '42', expect: 'invalid', description: 'quotes make it a string' },
  { input: true, expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Same move as the string gate — name the kind of value, and let the schema do the judging.
2. The primitive schema for numbers already turns away NaN and Infinity in Zod 4; you add nothing for that.
3. z.number()

## Solution

```ts
import { z } from "zod"

export const schema = z.number()
```
