---
id: t1-machine-int
tier: 1
topic: numbers
title: An integer that fits in the column
targetType: type Answer = number
note: The range is baked in — 32 bits means -2147483648 to 2147483647, no arguments needed.
api:
  - z.int32
docs:
  - label: Integers
    url: https://zod.dev/api#integers
---

## Brief

An id headed for a database column declared INTEGER — a signed 32-bit slot.
JavaScript will happily hold a bigger number; the column will not. The schema
has to refuse what the machine on the other end cannot store.

## Accepts

- Any whole number from -2147483648 up to 2147483647.
- Both of those boundary values exactly.

## Rejects

- 2147483648 and anything above — one past the top of 32 bits.
- -2147483649 and anything below.
- Fractions, and anything that is not a number.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 42, expect: 'valid' },
  { input: 2147483647, expect: 'valid', description: 'the largest value 32 bits can hold' },
  { input: -2147483648, expect: 'valid', description: 'the smallest' },
  { input: 2147483648, expect: 'invalid', description: 'one past the top' },
  { input: -2147483649, expect: 'invalid' },
  { input: 3.14, expect: 'invalid' },
  { input: '42', expect: 'invalid' },
]
```

## Hints

1. An integer bound to a machine width — the limits come from the hardware format, not from your domain.
2. Zod ships integer schemas with the machine ranges built in, named after the width in bits; no min or max to write yourself.
3. z.int32()

## Solution

```ts
import { z } from "zod"

export const schema = z.int32()
```
