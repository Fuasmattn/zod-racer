---
id: t2-nested-object
tier: 2
topic: objects
title: A shipping address
targetType: type Answer = { ref: string; address: { line1: string; city: string; postcode: string } }
api:
  - z.object
  - z.string().min
  - z.string().regex
docs:
  - label: Objects
    url: https://zod.dev/api#objects
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

An order carries a reference and a shipping address — and the address is a
thing of its own, with its own parts. A schema is a value, so one shape can sit
inside another.

## Accepts

- ref, line1 and city: any non-empty string.
- postcode: exactly five digits.

## Rejects

- An order with no address. The nested object is required.
- A postcode of any other length, or one containing letters.
- An empty string anywhere.
- An address given as a string rather than an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  {
    input: { ref: 'A-1', address: { line1: '1 High St', city: 'Ely', postcode: '12345' } },
    expect: 'valid',
  },
  { input: { ref: 'A-1' }, expect: 'invalid', description: 'the address is required' },
  {
    input: { ref: 'A-1', address: { line1: '1 High St', city: 'Ely', postcode: '1234' } },
    expect: 'invalid',
  },
  {
    input: { ref: 'A-1', address: { line1: '1 High St', city: 'Ely', postcode: 'ABCDE' } },
    expect: 'invalid',
  },
  {
    input: { ref: 'A-1', address: { line1: '', city: 'Ely', postcode: '12345' } },
    expect: 'invalid',
  },
  { input: { ref: 'A-1', address: 'Ely' }, expect: 'invalid', description: 'a string is not an address' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. A schema is a value. It can go anywhere another schema goes, including inside an object.
2. Give the address key an object schema of its own; for the postcode, a regex anchored at both ends is the direct route.
3. z.object({ ref: z.string().min(1), address: z.object({ line1: z.string().min(1), city: z.string().min(1), postcode: z.string().regex(/^\d{5}$/) }) })

## Solution

```ts
import { z } from "zod"

export const schema = z.object({
  ref: z.string().min(1),
  address: z.object({
    line1: z.string().min(1),
    city: z.string().min(1),
    postcode: z.string().regex(/^\d{5}$/),
  }),
})
```
