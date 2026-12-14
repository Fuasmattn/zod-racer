---
id: t2-first-object
tier: 2
topic: objects
title: A user takes shape
targetType: type Answer = { id: string; email: string; age: number }
note: Unknown keys are dropped, not rejected — { id, email, age, nope } parses without nope.
api:
  - z.object
  - z.email
  - z.string().min
  - z.int
docs:
  - label: Objects
    url: https://zod.dev/api#objects
  - label: Emails
    url: https://zod.dev/api#emails
---

## Brief

Everything so far was a single value. Real data has named parts: a user is an
id, an email and an age, together in one object — and each part keeps the
rules it would have on its own.

## Accepts

- An object with all three keys: a non-empty id, an email, a whole age of zero or more.
- Extra keys — they are quietly dropped from the output, not rejected.

## Rejects

- A missing key. All three are required.
- A part that breaks its own rule: an empty id, a non-email email, a negative or fractional age.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

// Two parts down, one to go: the age is a whole number, zero or more.
export const schema = z.object({
  id: z.string().min(1),
  email: z.email(),
})
```

## Fixtures

```ts
const fixtures = [
  { input: { id: 'u_1', email: 'ada@example.com', age: 36 }, expect: 'valid' },
  { input: { id: 'u_1', email: 'ada@example.com', age: 0 }, expect: 'valid' },
  {
    input: { id: 'u_1', email: 'ada@example.com', age: 36, nope: true },
    expect: 'valid',
    output: { id: 'u_1', email: 'ada@example.com', age: 36 },
    description: 'unknown keys are stripped from the output',
  },
  { input: { id: 'u_1', email: 'ada@example.com' }, expect: 'invalid', description: 'age is required' },
  { input: { id: 'u_1', email: 'not-an-email', age: 36 }, expect: 'invalid' },
  { input: { id: '', email: 'ada@example.com', age: 36 }, expect: 'invalid' },
  { input: { id: 'u_1', email: 'ada@example.com', age: -1 }, expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Each key gets its own schema — the rules you already know, just placed inside a shape.
2. An age is an integer with a floor; Zod has a top-level integer schema you met on day 19.
3. z.object({ id: z.string().min(1), email: z.email(), age: z.int().min(0) })

## Solution

```ts
import { z } from "zod"

export const schema = z.object({
  id: z.string().min(1),
  email: z.email(),
  age: z.int().min(0),
})
```
