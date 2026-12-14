---
id: t3-clean-before-check
tier: 3
topic: transformation
title: Scrub it before the gate sees it
targetType: type Answer = string
note: The cleanup step receives raw, untyped input — anything at all — so look before you trim.
api:
  - z.preprocess
  - z.uuid
docs:
  - label: Preprocess
    url: https://zod.dev/api#preprocess
---

## Brief

Copy-pasted IDs arrive wearing whitespace, and the format check has no
tolerance for it. Yesterday you checked the value after changing it; today
the fix has to happen before the schema ever looks.

## Accepts

- A valid UUID, with or without surrounding whitespace; the trimmed UUID comes out.

## Rejects

- Anything that is not a UUID once trimmed.
- Anything that is not a string — trimming cannot invent one.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '  550e8400-e29b-41d4-a716-446655440000  ', expect: 'valid', output: '550e8400-e29b-41d4-a716-446655440000', description: 'the padding goes before the format check ever sees it' },
  { input: '550e8400-e29b-41d4-a716-446655440000', expect: 'valid', output: '550e8400-e29b-41d4-a716-446655440000' },
  { input: '550e8400-e29b-41d4-a716-446655440000\n', expect: 'valid', output: '550e8400-e29b-41d4-a716-446655440000', description: 'a trailing newline from a copy-paste' },
  { input: 'not-a-uuid', expect: 'invalid' },
  { input: '  not-a-uuid  ', expect: 'invalid', description: 'trimming does not make it a UUID' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. The format check is strict and runs first in every chain you know — so get in front of it.
2. z.preprocess runs a function on the raw input and hands the result to the schema; guard for non-strings yourself.
3. z.preprocess((value) => (typeof value === "string" ? value.trim() : value), z.uuid())

## Solution

```ts
import { z } from "zod"

export const schema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim() : value),
  z.uuid(),
)
```
