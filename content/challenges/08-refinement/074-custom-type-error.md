---
id: t3-custom-type-error
tier: 3
topic: refinement
title: A type error in your own words
targetType: type Answer = string
note: The message is matched as a case-insensitive substring; the wording is the challenge.
api:
  - z.string
docs:
  - label: Customizing errors
    url: https://zod.dev/error-customization
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

Accept any string. The interesting part is the rejection: a non-string must be turned away with A username is text — your words, not Zod's default phrasing.

## Accepts

- Any string at all, including the empty one — no length rule today.

## Rejects

- Anything that is not a string, with the error: A username is text.
- A missing value counts as the wrong type and gets the same words.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'mira', expect: 'valid' },
  { input: '', expect: 'valid', description: 'no length rule today' },
  { input: 42, expect: 'invalid', errorContains: 'A username is text' },
  { input: null, expect: 'invalid', errorContains: 'A username is text' },
  { input: undefined, expect: 'invalid', errorContains: 'A username is text', description: 'missing is the wrong type too' },
  { input: true, expect: 'invalid', errorContains: 'A username is text' },
]
```

## Hints

1. The type check is a check like any other — its message can be yours.
2. z.string takes an options object; its error property replaces the default wrong-type message (Zod 4: error, never message).
3. z.string({ error: "A username is text" })

## Solution

```ts
import { z } from "zod"

export const schema = z.string({ error: "A username is text" })
```
