---
id: t1-model-year
tier: 1
topic: numbers
title: The model year on the registration form
targetType: type Answer = number
note: Coercion first, then every check runs on the converted number.
api:
  - z.coerce.number
  - z.coerce.number().int
  - z.coerce.number().gte
docs:
  - label: Coercion
    url: https://zod.dev/api#coercion
  - label: Numbers
    url: https://zod.dev/api#numbers
---

## Brief

A vehicle registration form posts everything as text, including the model
year. Downstream it must be a number: a whole year, no earlier than 1886 —
the first automobile — and no later than 2027, since next year's models ship
early. Build the schema that takes the form's text and hands back the year.

## Accepts

- Numeric strings for whole years from 1886 to 2027 — output as numbers.
- Actual numbers in the same range.
- Both boundary years exactly.

## Rejects

- Years before 1886 or after 2027, however they arrive.
- Fractional years.
- Text that is not a number at all.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '1990', expect: 'valid', output: 1990 },
  { input: 2005, expect: 'valid', output: 2005 },
  { input: '1886', expect: 'valid', output: 1886, description: 'the first model year on record' },
  { input: '2027', expect: 'valid', output: 2027, description: 'next year, already in showrooms' },
  { input: '1885', expect: 'invalid', description: 'one year before the automobile' },
  { input: '2028', expect: 'invalid' },
  { input: '1990.5', expect: 'invalid', description: 'a model year is a whole number' },
  { input: 'soon', expect: 'invalid' },
]
```

## Hints

1. Three days in one: the value arrives as text and leaves as a number, must be whole, and must sit inside an inclusive range.
2. Start from the converting number schema of day 27, then chain the integer check and the inclusive bounds onto it — every check runs after the conversion.
3. z.coerce.number().int().gte(1886).lte(2027)

## Solution

```ts
import { z } from "zod"

export const schema = z.coerce.number().int().gte(1886).lte(2027)
```
