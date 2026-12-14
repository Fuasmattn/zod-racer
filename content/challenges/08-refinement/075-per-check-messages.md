---
id: t3-per-check-messages
tier: 3
topic: refinement
title: Each check says its piece
targetType: type Answer = string
api:
  - z.string
  - z.string().min
  - z.string().max
docs:
  - label: Customizing errors
    url: https://zod.dev/error-customization
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

A tag between 3 and 12 characters — day-5 material. New today: each bound explains itself. Too short says At least 3 characters; too long says At most 12 characters.

## Accepts

- A string of 3 to 12 characters, inclusive on both ends.

## Rejects

- Fewer than 3 characters, with the error: At least 3 characters.
- More than 12 characters, with the error: At most 12 characters.
- Anything that is not a string; the default type error is fine there.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'zod', expect: 'valid', description: 'three exactly' },
  { input: 'refinement', expect: 'valid' },
  { input: 'ab', expect: 'invalid', errorContains: 'At least 3 characters' },
  { input: '', expect: 'invalid', errorContains: 'At least 3 characters' },
  { input: 'a-rather-long-tag', expect: 'invalid', errorContains: 'At most 12 characters' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. Yesterday the message sat on the type itself; today each constraint carries its own.
2. .min and .max take a second argument, the same { error } object a schema takes.
3. z.string().min(3, { error: "At least 3 characters" }).max(12, { error: "At most 12 characters" })

## Solution

```ts
import { z } from "zod"

export const schema = z
  .string()
  .min(3, { error: "At least 3 characters" })
  .max(12, { error: "At most 12 characters" })
```
