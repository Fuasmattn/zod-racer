---
id: t2-shapes-in-union
tier: 2
topic: unions
title: Two doors, no sign
targetType: type Contact = { email: string } | { phone: string }
api:
  - z.union
  - z.object
  - z.email
  - z.string().min
docs:
  - label: Unions
    url: https://zod.dev/api#unions
  - label: Objects
    url: https://zod.dev/api#objects
---

## Brief

A contact is reached by email or by phone — two shapes, one field each. The
schema tries both doors and takes whichever fits. When neither does, notice
how little the error says about which door you meant: it only knows that
nothing matched. Remember that itch for tomorrow.

## Accepts

- An object with an email field holding a plausible email address.
- An object with a phone field holding a non-empty string.

## Rejects

- An email field that does not look like an email.
- A phone field holding the empty string.
- An object with neither field, or the right value under the wrong key.
- A bare string, however contact-shaped it reads.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { email: 'crew@zodracer.dev' }, expect: 'valid' },
  { input: { phone: '+49 151 1234567' }, expect: 'valid' },
  { input: { email: 'not-an-email' }, expect: 'invalid' },
  { input: { phone: '' }, expect: 'invalid' },
  { input: { mail: 'crew@zodracer.dev' }, expect: 'invalid', description: 'right value, wrong key — neither shape' },
  { input: {}, expect: 'invalid' },
  { input: 'crew@zodracer.dev', expect: 'invalid', description: 'a bare string is not either shape' },
]
```

## Hints

1. Each door is a shape you already know how to describe; the new part is offering both at once.
2. z.union works on object schemas exactly as it did on primitives — an array of options, tried in order.
3. z.union([z.object({ email: z.email() }), z.object({ phone: z.string().min(1) })])

## Solution

```ts
import { z } from "zod"

export const schema = z.union([
  z.object({ email: z.email() }),
  z.object({ phone: z.string().min(1) }),
])
```
