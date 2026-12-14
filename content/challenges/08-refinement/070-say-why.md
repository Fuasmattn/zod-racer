---
id: t3-say-why
tier: 3
topic: refinement
title: A no with a reason
targetType: type Answer = string
note: The message is matched as a case-insensitive substring of the first error. The wording is the challenge.
api:
  - z.string
  - z.string().refine
docs:
  - label: Refinements
    url: https://zod.dev/api#refine
  - label: Customizing errors
    url: https://zod.dev/error-customization
---

## Brief

Accept a string that reads the same backwards — a palindrome. A bare rule rejects with a shrug: Invalid input. This one should say what went wrong: Not the same backwards.

## Accepts

- Any string that equals its own reversal.
- A single character — it reads the same both ways.

## Rejects

- A string that reads differently backwards, with the error: Not the same backwards.
- Case counts — Noon reversed is nooN.
- Anything that is not a string; the default type error is fine there.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'racecar', expect: 'valid' },
  { input: 'noon', expect: 'valid' },
  { input: 'a', expect: 'valid', description: 'one character reads the same both ways' },
  { input: 'abc', expect: 'invalid', errorContains: 'Not the same backwards' },
  { input: 'Noon', expect: 'invalid', errorContains: 'Not the same backwards', description: 'case counts' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. The message a failing rule produces is not fixed — the schema can own the wording.
2. .refine takes a second argument, an options object whose error property is the message. Zod 4 calls it error, never message.
3. z.string().refine((s) => s === [...s].reverse().join(""), { error: "Not the same backwards" })

## Solution

```ts
import { z } from "zod"

export const schema = z
  .string()
  .refine((s) => s === [...s].reverse().join(""), { error: "Not the same backwards" })
```
