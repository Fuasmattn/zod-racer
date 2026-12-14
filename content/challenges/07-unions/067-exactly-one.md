---
id: t2-exactly-one
tier: 2
topic: unions
title: One unit, not both
targetType: type Measurement = { cm: number } | { inches: number }
api:
  - z.xor
  - z.object
  - z.number
docs:
  - label: Exclusive unions
    url: https://zod.dev/api#exclusive-unions-xor
  - label: Objects
    url: https://zod.dev/api#objects
---

## Brief

A measurement arrives in centimetres or in inches — an object carrying one
field or the other. An object carrying both is ambiguous, and a plain
either-or would happily wave it through: each shape ignores the extra key, so
the input fits both. This schema must refuse anything that fits more than one
description.

## Accepts

- An object with a numeric cm field and no inches.
- An object with a numeric inches field and no cm.

## Rejects

- An object with both cm and inches — it matches both shapes, which is exactly the problem.
- An object with neither field.
- A unit field holding something that is not a number.
- A bare number with no unit at all.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { cm: 180 }, expect: 'valid' },
  { input: { inches: 71 }, expect: 'valid' },
  {
    input: { cm: 180, inches: 71 },
    expect: 'invalid',
    description: 'fits both shapes — ambiguous, so refused',
  },
  { input: {}, expect: 'invalid', description: 'fits neither shape' },
  { input: { cm: '180' }, expect: 'invalid' },
  { input: 180, expect: 'invalid', description: 'a number with no unit' },
]
```

## Hints

1. The usual either-or counts one match as enough and never minds a second; here a second match is the failure.
2. z.xor is the exclusive union: it takes the array of options and passes only when exactly one of them matches.
3. z.xor([z.object({ cm: z.number() }), z.object({ inches: z.number() })])

## Solution

```ts
import { z } from "zod"

export const schema = z.xor([
  z.object({ cm: z.number() }),
  z.object({ inches: z.number() }),
])
```
