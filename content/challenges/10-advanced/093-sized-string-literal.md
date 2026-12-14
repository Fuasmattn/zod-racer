---
id: t3-sized-string-literal
tier: 3
topic: advanced
title: A number wearing px
targetType: type Answer = `${number}px`
api:
  - z.templateLiteral
  - z.number
docs:
  - label: Template literals
    url: https://zod.dev/api#template-literals
---

## Brief

A CSS-ish size: a number, immediately followed by px, as one string. The
number part must really be a number — decimals and minus signs included,
letters not.

## Accepts

- A string that is a number followed directly by px.
- Decimal and negative numbers before the unit.

## Rejects

- px with no number, or whitespace between number and unit.
- Any other unit.
- A bare number — the unit is part of the string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '16px', expect: 'valid' },
  { input: '1.5px', expect: 'valid', description: 'the number grammar includes decimals' },
  { input: '-4px', expect: 'valid', description: 'and negatives' },
  { input: 'px', expect: 'invalid' },
  { input: '16 px', expect: 'invalid', description: 'no room between number and unit' },
  { input: '16em', expect: 'invalid' },
  { input: 16, expect: 'invalid', description: 'a number alone is not the string' },
]
```

## Hints

1. A regex would work — you wrote one on day 14 — but you would be rebuilding the number grammar by hand.
2. Zod can assemble the string type from parts, like a TypeScript template literal type: an array of schemas and literal fragments.
3. z.templateLiteral([z.number(), "px"])

## Solution

```ts
import { z } from "zod"

export const schema = z.templateLiteral([z.number(), "px"])
```
