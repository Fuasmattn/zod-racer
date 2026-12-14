---
id: t3-known-instance
tier: 3
topic: advanced
title: A real Error, not a lookalike
targetType: type Answer = Error
api:
  - z.instanceof
docs:
  - label: Instanceof
    url: https://zod.dev/api#instanceof
---

## Brief

Accept an actual Error — something constructed with new, carrying the right
prototype — not a plain object that merely has the same fields.

## Accepts

- Any Error instance.
- Subclasses too — a TypeError is an Error.

## Rejects

- A plain object with a message property, however convincing.
- A string that reads like an error.
- null and other non-objects.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: new Error('engine flooded'), expect: 'valid' },
  { input: new TypeError('thrust is not a number'), expect: 'valid', description: 'a subclass passes the same gate' },
  {
    input: { message: 'engine flooded' },
    expect: 'invalid',
    description: 'the right field, the wrong ancestry',
  },
  { input: { name: 'Error', message: 'engine flooded', stack: '' }, expect: 'invalid' },
  { input: 'Error: engine flooded', expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Shape is not the test here — ancestry is; two objects with identical fields can differ in what constructed them.
2. Zod can wrap the instanceof operator for any class into a schema.
3. z.instanceof(Error)

## Solution

```ts
import { z } from "zod"

export const schema = z.instanceof(Error)
```
