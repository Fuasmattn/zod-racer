---
id: t3-branded-id
tier: 3
topic: advanced
title: A uuid with a name tag
targetType: type Answer = string & z.$brand<"UserId">
note: The brand is a type-level fence — z.infer gives a branded string a plain string will not satisfy. At runtime, and to the grader, this is exactly the uuid check from day 10.
api:
  - z.uuid
  - z.uuid().brand
docs:
  - label: Branded types
    url: https://zod.dev/api#branded-types
  - label: UUIDs
    url: https://zod.dev/api#uuids
---

## Brief

A user id is a uuid — but so is a session id, and the compiler happily mixes
them up. Validate the uuid and stamp its inferred type as UserId, so only
values that went through this schema count as one.

## Accepts

- Any valid uuid string.

## Rejects

- Strings that are not uuids.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '550e8400-e29b-41d4-a716-446655440000', expect: 'valid' },
  { input: '123e4567-e89b-12d3-a456-426614174000', expect: 'valid' },
  { input: 'not-a-uuid', expect: 'invalid' },
  {
    input: '550e8400e29b41d4a716446655440000',
    expect: 'invalid',
    description: 'the dashes are part of the format',
  },
  { input: '', expect: 'invalid' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. Two ids can share a format and still mean different things — the distinction you need lives in the types, not in the data.
2. A chained call tags the inferred output type with a label; the runtime stays exactly the uuid check underneath.
3. z.uuid().brand("UserId")

## Solution

```ts
import { z } from "zod"

export const schema = z.uuid().brand("UserId")
```
