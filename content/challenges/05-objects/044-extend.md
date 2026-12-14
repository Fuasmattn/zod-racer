---
id: t2-extend
tier: 2
topic: objects
title: Same base, two more fields
targetType: type Answer = { id: string; name: string; email: string; admin: boolean }
note: The base schema's rules keep applying — extending adds fields, it does not loosen anything.
api:
  - z.object().extend
  - z.email
  - z.boolean
docs:
  - label: Extend
    url: https://zod.dev/api#extend
  - label: Objects
    url: https://zod.dev/api#objects
---

## Brief

Every account has an id and a name — that schema already exists and other code
uses it. A registered account is the same thing plus an email and an admin
flag. Build on the base; don't fork it.

## Accepts

- An object with all four fields: the base's id and name, plus a valid email and a boolean admin flag.

## Rejects

- The base shape alone — the two new fields are required.
- The new fields alone — the base fields still apply.
- A broken value anywhere: empty id or name, bad email, non-boolean admin.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

const account = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
})

export const schema = account
```

## Fixtures

```ts
const fixtures = [
  {
    input: { id: 'u_1', name: 'Ada', email: 'ada@example.com', admin: false },
    expect: 'valid',
  },
  {
    input: { id: 'u_1', name: 'Ada', email: 'ada@example.com', admin: true },
    expect: 'valid',
  },
  { input: { id: 'u_1', name: 'Ada' }, expect: 'invalid', description: 'the base alone is no longer enough' },
  { input: { email: 'ada@example.com', admin: true }, expect: 'invalid', description: 'the base fields still apply' },
  { input: { id: '', name: 'Ada', email: 'ada@example.com', admin: false }, expect: 'invalid' },
  { input: { id: 'u_1', name: 'Ada', email: 'nope', admin: false }, expect: 'invalid' },
  { input: { id: 'u_1', name: 'Ada', email: 'ada@example.com', admin: 'yes' }, expect: 'invalid' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. Don't copy the base's fields into a new schema — derive the bigger schema from the smaller one.
2. An object schema can grow: hand it an object of additional fields and you get a new schema back.
3. account.extend({ email: z.email(), admin: z.boolean() })

## Solution

```ts
import { z } from "zod"

const account = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
})

export const schema = account.extend({
  email: z.email(),
  admin: z.boolean(),
})
```
