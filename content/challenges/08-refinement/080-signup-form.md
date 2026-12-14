---
id: t3-signup-form
tier: 3
topic: refinement
title: A signup form that talks back
targetType: type Answer = { email: string; password: string; confirm: string }
note: Every rejection should read like a form, not a stack trace.
api:
  - z.object
  - z.email
  - z.string().min
  - z.object().refine
docs:
  - label: Customizing errors
    url: https://zod.dev/error-customization
  - label: Refinements
    url: https://zod.dev/api#refine
  - label: Emails
    url: https://zod.dev/api#emails
---

## Brief

The signup form for Zod Racer: an email, a password of at least 8 characters, and a confirm that must match it. Each failure speaks in form language: a bad email says Enter a valid email address, a short password says At least 8 characters, and a mismatch lands on confirm as Passwords do not match.

## Accepts

- An object with a well-formed email, a password of 8 or more characters, and a confirm equal to it.

## Rejects

- A malformed email, with the error on email: Enter a valid email address.
- A password under 8 characters, with the error on password: At least 8 characters.
- A confirm that differs from password, with the error on confirm: Passwords do not match.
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
  { input: { email: 'mira@zodracer.dev', password: 'swordfish', confirm: 'swordfish' }, expect: 'valid' },
  { input: { email: 'pit@crew.io', password: 'hunter22', confirm: 'hunter22' }, expect: 'valid', description: 'eight exactly' },
  { input: { email: 'not-an-email', password: 'swordfish', confirm: 'swordfish' }, expect: 'invalid', errorContains: 'email: Enter a valid email address' },
  { input: { email: 'mira@zodracer.dev', password: 'short', confirm: 'short' }, expect: 'invalid', errorContains: 'password: At least 8 characters' },
  { input: { email: 'mira@zodracer.dev', password: 'swordfish', confirm: 'sword fish' }, expect: 'invalid', errorContains: 'confirm: Passwords do not match' },
  { input: { email: 'mira@zodracer.dev', password: 'swordfish' }, expect: 'invalid' },
  { input: 'mira@zodracer.dev', expect: 'invalid' },
]
```

## Hints

1. Four earlier days in one form: an object, a format, messages on each check, and a rule that sees two fields at once.
2. Give z.email and .min their own { error }; the match rule is an object-level refine with error and a path pointing at confirm.
3. z.object({ email: z.email({ error: "Enter a valid email address" }), password: z.string().min(8, { error: "At least 8 characters" }), confirm: z.string() }).refine((v) => v.password === v.confirm, { error: "Passwords do not match", path: ["confirm"] })

## Solution

```ts
import { z } from "zod"

export const schema = z
  .object({
    email: z.email({ error: "Enter a valid email address" }),
    password: z.string().min(8, { error: "At least 8 characters" }),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    error: "Passwords do not match",
    path: ["confirm"],
  })
```
