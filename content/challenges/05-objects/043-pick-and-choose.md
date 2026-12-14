---
id: t2-pick-and-choose
tier: 2
topic: objects
title: Take only what you need
targetType: type Answer = { name: string; email: string }
note: Don't retype the fields — derive the small schema from the big one, so there is one source of truth.
api:
  - z.object().pick
  - z.object().omit
  - z.email
docs:
  - label: Pick
    url: https://zod.dev/api#pick
  - label: Omit
    url: https://zod.dev/api#omit
---

## Brief

The full user schema already exists — id, email, name, createdAt. The public
profile endpoint only ever shows name and email. Carve the smaller schema out
of the bigger one instead of writing the fields twice.

## Accepts

- An object with a non-empty name and a valid email.
- Leftover keys from the full user, like id — they are unknown keys now, and are stripped.

## Rejects

- A missing name or email; the two kept fields are still required.
- A name or email that breaks its own rule.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

const user = z.object({
  id: z.string().min(1),
  email: z.email(),
  name: z.string().min(1),
  createdAt: z.iso.datetime(),
})

export const schema = user
```

## Fixtures

```ts
const fixtures = [
  { input: { name: 'Ada', email: 'ada@example.com' }, expect: 'valid' },
  {
    input: { name: 'Ada', email: 'ada@example.com', id: 'u_1' },
    expect: 'valid',
    output: { name: 'Ada', email: 'ada@example.com' },
    description: 'id is not part of this schema anymore — just an unknown key',
  },
  { input: { name: 'Ada' }, expect: 'invalid', description: 'email is still required' },
  { input: { email: 'ada@example.com' }, expect: 'invalid' },
  { input: { name: '', email: 'ada@example.com' }, expect: 'invalid' },
  { input: { name: 'Ada', email: 'not-an-email' }, expect: 'invalid' },
  { input: 'Ada', expect: 'invalid' },
]
```

## Hints

1. The big schema is the source of truth; the small one should be derived from it, not written again.
2. An object schema can hand you a copy with only the keys you name — or with the keys you name removed.
3. user.pick({ name: true, email: true }) — or equivalently user.omit({ id: true, createdAt: true })

## Solution

```ts
import { z } from "zod"

const user = z.object({
  id: z.string().min(1),
  email: z.email(),
  name: z.string().min(1),
  createdAt: z.iso.datetime(),
})

export const schema = user.pick({ name: true, email: true })
```
