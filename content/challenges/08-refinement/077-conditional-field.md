---
id: t3-conditional-field
tier: 3
topic: refinement
title: A field that depends on another
targetType: type Answer = { method: "card" | "cash"; cardNumber?: string }
note: The rule only requires, never forbids — cash may still carry a card number.
api:
  - z.object
  - z.enum
  - z.string().optional
  - z.object().refine
docs:
  - label: Refinements
    url: https://zod.dev/api#refine
  - label: Enums
    url: https://zod.dev/api#enums
---

## Brief

A payment: method is card or cash. A card payment must carry a cardNumber; cash needs none. One field decides whether another may be missing.

## Accepts

- A cash payment with no card number.
- A card payment with a cardNumber string.
- A cash payment that carries a card number anyway.

## Rejects

- A card payment without a cardNumber, with the error landing on cardNumber: A card payment needs a card number.
- A method outside card and cash.
- A cardNumber that is not a string.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { method: 'cash' }, expect: 'valid' },
  { input: { method: 'card', cardNumber: '4242424242424242' }, expect: 'valid' },
  { input: { method: 'cash', cardNumber: '4242424242424242' }, expect: 'valid', description: 'the rule requires, it never forbids' },
  { input: { method: 'card' }, expect: 'invalid', errorContains: 'cardNumber: A card payment needs a card number' },
  { input: { method: 'wire' }, expect: 'invalid' },
  { input: { method: 'card', cardNumber: 4242424242424242 }, expect: 'invalid', description: 'a number is not a string' },
  { input: 'card', expect: 'invalid' },
]
```

## Hints

1. No field modifier can see the other field — the condition lives above both (when each variant has its own shape, a discriminated union, day 63, is often the cleaner tool).
2. Refine on the object: pass when method is not card, or when cardNumber is present; point the error at cardNumber.
3. z.object({ method: z.enum(["card", "cash"]), cardNumber: z.string().optional() }).refine((v) => v.method !== "card" || v.cardNumber !== undefined, { error: "A card payment needs a card number", path: ["cardNumber"] })

## Solution

```ts
import { z } from "zod"

export const schema = z
  .object({
    method: z.enum(["card", "cash"]),
    cardNumber: z.string().optional(),
  })
  .refine((v) => v.method !== "card" || v.cardNumber !== undefined, {
    error: "A card payment needs a card number",
    path: ["cardNumber"],
  })
```
