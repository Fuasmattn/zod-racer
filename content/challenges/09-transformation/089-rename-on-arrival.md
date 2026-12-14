---
id: t3-rename-on-arrival
tier: 3
topic: transformation
title: The payload speaks snake_case
targetType: type Answer = { firstName: string; lastName: string }
api:
  - z.object
  - z.object().transform
docs:
  - label: Transforms
    url: https://zod.dev/api#transform
  - label: Objects
    url: https://zod.dev/api#objects
---

## Brief

The API you consume sends snake_case; your codebase speaks camelCase.
Validate the shape as it arrives, then hand back the renamed version — nobody
downstream should ever see an underscore.

## Accepts

- An object with non-empty first_name and last_name strings; it comes out carrying firstName and lastName instead.

## Rejects

- The camelCase shape as input — that is the output, not the input.
- An empty name, or a missing field.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { first_name: 'Ada', last_name: 'Lovelace' }, expect: 'valid', output: { firstName: 'Ada', lastName: 'Lovelace' } },
  { input: { first_name: 'Zod', last_name: 'Racer' }, expect: 'valid', output: { firstName: 'Zod', lastName: 'Racer' } },
  { input: { firstName: 'Ada', lastName: 'Lovelace' }, expect: 'invalid', description: 'camelCase is what comes out, not what goes in' },
  { input: { first_name: '', last_name: 'Lovelace' }, expect: 'invalid', description: 'an empty name' },
  { input: { first_name: 'Ada' }, expect: 'invalid', description: 'a missing field' },
  { input: 'Ada Lovelace', expect: 'invalid' },
]
```

## Hints

1. The shape that arrives and the shape you return do not have to match.
2. .transform on an object schema receives the parsed object and may return a brand-new one, keys and all.
3. z.object({ first_name: z.string().min(1), last_name: z.string().min(1) }).transform((raw) => ({ firstName: raw.first_name, lastName: raw.last_name }))

## Solution

```ts
import { z } from "zod"

export const schema = z
  .object({
    first_name: z.string().min(1),
    last_name: z.string().min(1),
  })
  .transform((raw) => ({
    firstName: raw.first_name,
    lastName: raw.last_name,
  }))
```
