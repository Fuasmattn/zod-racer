---
id: t2-optional-field
tier: 2
topic: objects
title: A phone number they might not have
targetType: type Answer = { name: string; phone?: string }
note: Optional is a property of the value, not of the object around it.
api:
  - z.object
  - z.string().optional
  - z.string().min
docs:
  - label: Objects
    url: https://zod.dev/api#objects
  - label: Optionals
    url: https://zod.dev/api#optionals
---

## Brief

A contact always has a name, but not everyone gives a phone number. The key may
be left out entirely, or sent with an undefined value — both mean the same
thing here: no number.

## Accepts

- A non-empty name with no phone key at all.
- A non-empty name with phone present but undefined.
- A non-empty name with a non-empty phone string.

## Rejects

- A missing or empty name. Only the phone is negotiable.
- A phone that is present but not a string — null included.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { name: 'Ada', phone: '555-0199' }, expect: 'valid' },
  { input: { name: 'Ada' }, expect: 'valid', description: 'the key may be absent' },
  {
    input: { name: 'Ada', phone: undefined },
    expect: 'valid',
    description: 'present-but-undefined counts as absent',
  },
  { input: { name: 'Ada', phone: 5550199 }, expect: 'invalid', description: 'when given, it must be a string' },
  { input: { name: 'Ada', phone: null }, expect: 'invalid', description: 'null is a value, not an absence' },
  { input: { phone: '555-0199' }, expect: 'invalid', description: 'the name is not optional' },
  { input: { name: '', phone: '555-0199' }, expect: 'invalid' },
  { input: 'Ada', expect: 'invalid' },
]
```

## Hints

1. You met this on day 29 for a lone value — the same wrapper works on a value that lives inside an object.
2. Mark the phone value as allowed to be undefined; an object schema then also lets the key go missing.
3. z.object({ name: z.string().min(1), phone: z.string().min(1).optional() })

## Solution

```ts
import { z } from "zod"

export const schema = z.object({
  name: z.string().min(1),
  phone: z.string().min(1).optional(),
})
```
