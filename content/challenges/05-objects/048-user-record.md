---
id: t2-user-record
tier: 2
topic: objects
title: A user record, by the book
targetType: type Answer = { id: string; email: string; profile: { name: string; city?: string }; newsletter: boolean }
note: Checkpoint — nothing new today, just the leg assembled: strict outer shape, nested profile, a format, a fallback.
api:
  - z.strictObject
  - z.object
  - z.email
  - z.boolean().default
  - z.string().min
docs:
  - label: Strict objects
    url: https://zod.dev/api#zstrictobject
  - label: Objects
    url: https://zod.dev/api#objects
  - label: Emails
    url: https://zod.dev/api#emails
  - label: Defaults
    url: https://zod.dev/api#defaults
---

## Brief

The signup endpoint stores a user record: an id, an email, a nested profile,
and a newsletter flag that is false unless the caller says otherwise. The
record is written straight to the database, so a key you did not declare must
fail the whole request — no silent trimming at this boundary.

## Accepts

- A non-empty id and a valid email.
- A nested profile with a non-empty name; its city is a non-empty string or absent.
- A newsletter boolean — and when it is left out, the output carries newsletter: false.

## Rejects

- Any undeclared top-level key, however plausible.
- A missing id, email or profile, or an email that is not one.
- An empty name, or a newsletter value that is not a boolean.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  {
    input: {
      id: 'u_1',
      email: 'ada@example.com',
      profile: { name: 'Ada', city: 'Ely' },
      newsletter: true,
    },
    expect: 'valid',
    output: {
      id: 'u_1',
      email: 'ada@example.com',
      profile: { name: 'Ada', city: 'Ely' },
      newsletter: true,
    },
  },
  {
    input: { id: 'u_1', email: 'ada@example.com', profile: { name: 'Ada' } },
    expect: 'valid',
    output: { id: 'u_1', email: 'ada@example.com', profile: { name: 'Ada' }, newsletter: false },
    description: 'the flag falls back to false; the city may simply be absent',
  },
  {
    input: { id: 'u_1', email: 'ada@example.com', profile: { name: 'Ada' }, admin: true },
    expect: 'invalid',
    description: 'an undeclared key fails the whole record',
  },
  { input: { id: 'u_1', email: 'not-an-email', profile: { name: 'Ada' } }, expect: 'invalid' },
  { input: { id: 'u_1', email: 'ada@example.com' }, expect: 'invalid', description: 'the profile is required' },
  { input: { id: 'u_1', email: 'ada@example.com', profile: { name: '' } }, expect: 'invalid' },
  {
    input: { id: 'u_1', email: 'ada@example.com', profile: { name: 'Ada' }, newsletter: 'yes' },
    expect: 'invalid',
  },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Nothing new today: a shape that rejects stowaways, a shape inside it, a known format, and a value that fills itself in.
2. The outer object is the strict variant from day 40; the profile nests like day 38; the email is day 9's top-level format; the flag takes day 32's fallback.
3. z.strictObject({ id: z.string().min(1), email: z.email(), profile: z.object({ name: z.string().min(1), city: z.string().min(1).optional() }), newsletter: z.boolean().default(false) })

## Solution

```ts
import { z } from "zod"

export const schema = z.strictObject({
  id: z.string().min(1),
  email: z.email(),
  profile: z.object({
    name: z.string().min(1),
    city: z.string().min(1).optional(),
  }),
  newsletter: z.boolean().default(false),
})
```
