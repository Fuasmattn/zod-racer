---
id: t3-matching-fields
tier: 3
topic: refinement
title: Two fields that must agree
targetType: type Answer = { password: string; confirm: string }
api:
  - z.object
  - z.object().refine
  - z.string().min
docs:
  - label: Refinements
    url: https://zod.dev/api#refine
  - label: Objects
    url: https://zod.dev/api#objects
---

## Brief

A signup payload: a password of at least 8 characters, and a confirm field. Each field can be fine on its own; the payload is only right when both hold the same string. The rule needs to see both at once.

## Accepts

- An object where password has 8 or more characters and confirm equals it exactly.

## Rejects

- A confirm that differs from password, even by one character.
- A password under 8 characters, even when confirm matches it.
- A missing field.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { password: 'hunter2hunter2', confirm: 'hunter2hunter2' }, expect: 'valid' },
  { input: { password: 'swordfish', confirm: 'swordfish' }, expect: 'valid' },
  { input: { password: 'hunter2hunter2', confirm: 'hunter2' }, expect: 'invalid' },
  { input: { password: 'short', confirm: 'short' }, expect: 'invalid', description: 'matching, but too short' },
  { input: { password: 'swordfish' }, expect: 'invalid' },
  { input: 'swordfish', expect: 'invalid' },
]
```

## Hints

1. Per-field rules cannot see each other; this rule needs the whole object at once.
2. Attach .refine to the object, not to either field — the predicate receives the parsed object.
3. z.object({ password: z.string().min(8), confirm: z.string() }).refine((v) => v.password === v.confirm)

## Solution

```ts
import { z } from "zod"

export const schema = z
  .object({
    password: z.string().min(8),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm)
```
