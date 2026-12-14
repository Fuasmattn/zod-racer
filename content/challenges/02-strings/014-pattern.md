---
id: t1-pattern
tier: 1
topic: strings
title: A shape of your own
targetType: type Answer = string
api:
  - z.string().regex
docs:
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

Order codes look like ORD-1234: the literal prefix ORD-, then exactly four
digits. No format in the standard library knows your order codes — this shape
is yours alone to describe.

## Accepts

- ORD-, a hyphen included, then exactly four digits.

## Rejects

- Lowercase ord-, too few or too many digits.
- A code buried inside a longer string.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'ORD-1234', expect: 'valid' },
  { input: 'ORD-0007', expect: 'valid', description: 'leading zeros are still digits' },
  { input: 'ord-1234', expect: 'invalid', description: 'case counts' },
  { input: 'ORD-123', expect: 'invalid' },
  { input: 'ORD-12345', expect: 'invalid' },
  { input: 'order ORD-1234 shipped', expect: 'invalid', description: 'catches an unanchored pattern' },
  { input: 1234, expect: 'invalid' },
]
```

## Hints

1. When no built-in format fits, you describe the shape yourself, character by character.
2. Strings take a regular expression as a check — anchor it at both ends or substrings sneak through.
3. z.string().regex(/^ORD-\d{4}$/)

## Solution

```ts
import { z } from "zod"

export const schema = z.string().regex(/^ORD-\d{4}$/)
```
