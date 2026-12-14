---
id: t2-id-of-two-kinds
tier: 2
topic: unions
title: An id of two kinds
targetType: type Id = string | number
api:
  - z.union
  - z.uuid
  - z.int().positive
docs:
  - label: Unions
    url: https://zod.dev/api#unions
  - label: UUIDs
    url: https://zod.dev/api#uuids
  - label: Integers
    url: https://zod.dev/api#integers
---

## Brief

The new service issues UUIDs; the legacy database used auto-incremented row
numbers. Both ids are still in circulation, so one schema has to honour both:
a UUID string, or a whole number above zero.

## Accepts

- A well-formed UUID string.
- A positive whole number — 1 and up.

## Rejects

- Strings that are not UUIDs, including the empty one.
- Zero and negative numbers — rows start counting at 1.
- Fractional numbers.
- null and anything else that is neither kind.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'a2f6e8c4-3d9b-4f1e-8c2a-5b7d9e0f1a2b', expect: 'valid' },
  { input: 7, expect: 'valid' },
  { input: 1, expect: 'valid', description: 'the first row ever inserted' },
  { input: 'not-a-uuid', expect: 'invalid' },
  { input: 0, expect: 'invalid', description: 'rows start at 1' },
  { input: -4, expect: 'invalid' },
  { input: 2.5, expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Two kinds of id, each one you have validated before — days 10 and 19, joined by day 61's trick.
2. z.union of a UUID schema and an integer schema; the integer still needs its floor.
3. z.union([z.uuid(), z.int().positive()])

## Solution

```ts
import { z } from "zod"

export const schema = z.union([z.uuid(), z.int().positive()])
```
