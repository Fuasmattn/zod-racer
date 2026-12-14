---
id: t2-this-or-that
tier: 2
topic: unions
title: Text or a number
targetType: type Setting = string | number
api:
  - z.union
  - z.string
  - z.number
docs:
  - label: Unions
    url: https://zod.dev/api#unions
---

## Brief

A config file allows a setting to be written as quoted text or as a bare
number. The schema must be happy with either whole type — any string, any
number — and nothing else.

## Accepts

- Any string, including the empty one.
- Any number, including 0.

## Rejects

- Booleans — true is not the string "true" and not a number.
- null and undefined.
- Objects and arrays.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'dark', expect: 'valid' },
  { input: '', expect: 'valid', description: 'any string, even the empty one' },
  { input: 42, expect: 'valid' },
  { input: 0, expect: 'valid' },
  { input: true, expect: 'invalid', description: 'a third type is not in the deal' },
  { input: null, expect: 'invalid' },
  { input: {}, expect: 'invalid' },
]
```

## Hints

1. Not one schema stretched to cover two types — two schemas, and the value must satisfy one of them.
2. z.union takes an array of schemas and accepts whatever any one of them accepts.
3. z.union([z.string(), z.number()])

## Solution

```ts
import { z } from "zod"

export const schema = z.union([z.string(), z.number()])
```
