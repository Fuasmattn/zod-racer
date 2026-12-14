---
id: t1-no-longer-optional
tier: 1
topic: optionality
title: Required after all
targetType: type Answer = string
note: The output type narrows back to string — undefined is gone at both levels.
api:
  - z.string
  - z.string().min
  - z.string().optional
  - z.string().optional().nonoptional
docs:
  - label: Optionals
    url: https://zod.dev/api#optionals
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

The beta signup form let people skip the display name, and the shared schema
still says so. Launch day: the field is mandatory. The draft schema is used
elsewhere and cannot be rewritten — take the permission to be absent back out
of it, from the outside.

## Accepts

- A string of one character or more, same as the draft always demanded.

## Rejects

- undefined. The whole point of today — absence is no longer an option.
- The empty string. The draft's old floor did not go anywhere.
- null, and anything else that is not a string.

## Starter

```ts
import { z } from "zod"

// Inherited from the beta form, where skipping the name was allowed.
// It is shared — build on it, do not rewrite it.
const draft = z.string().min(1).optional()

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'ada', expect: 'valid' },
  { input: 'z', expect: 'valid', description: 'one character still clears the old floor' },
  { input: undefined, expect: 'invalid', description: 'launch day — no more skipping' },
  { input: '', expect: 'invalid', description: 'the old rules still hold underneath' },
  { input: null, expect: 'invalid' },
  { input: 7, expect: 'invalid' },
]
```

## Hints

1. Day 29 added the permission to be absent as a wrapper. Today the same permission has to come off again — without touching what sits underneath.
2. Optionality has an inverse: a wrapper that strips undefined back out of whatever a schema accepts.
3. draft.nonoptional() — in full, z.string().min(1).optional().nonoptional()

## Solution

```ts
import { z } from "zod"

const draft = z.string().min(1).optional()

export const schema = draft.nonoptional()
```
