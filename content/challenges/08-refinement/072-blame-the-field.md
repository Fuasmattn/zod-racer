---
id: t3-blame-the-field
tier: 3
topic: refinement
title: An error that points somewhere
targetType: type Answer = { min: number; max: number }
note: Errors render as field: message — the field name is part of what the fixtures assert.
api:
  - z.object
  - z.object().refine
  - z.number
docs:
  - label: Refinements
    url: https://zod.dev/api#refine
  - label: Customizing errors
    url: https://zod.dev/error-customization
---

## Brief

A range with a min and a max, where max may not fall below min. Yesterday's object-level rule complains from nowhere in particular; a form wants the complaint under one field — on max, reading: max: Cannot be less than min.

## Accepts

- An object of two numbers where max is greater than or equal to min.
- Equal bounds — a range of one point is still a range.

## Rejects

- A max below min, with the error landing on max: Cannot be less than min.
- A missing field.
- A bound that is not a number.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { min: 1, max: 10 }, expect: 'valid' },
  { input: { min: 5, max: 5 }, expect: 'valid', description: 'equal bounds are allowed' },
  { input: { min: 10, max: 1 }, expect: 'invalid', errorContains: 'max: Cannot be less than min' },
  { input: { min: 0, max: -1 }, expect: 'invalid', errorContains: 'max: Cannot be less' },
  { input: { min: 1 }, expect: 'invalid' },
  { input: { min: '1', max: 10 }, expect: 'invalid' },
]
```

## Hints

1. The rule is object-level, but the blame does not have to be — an issue can land on a field.
2. Next to error, the refine options take a path: an array naming the field the issue attaches to.
3. z.object({ min: z.number(), max: z.number() }).refine((v) => v.max >= v.min, { error: "Cannot be less than min", path: ["max"] })

## Solution

```ts
import { z } from "zod"

export const schema = z
  .object({
    min: z.number(),
    max: z.number(),
  })
  .refine((v) => v.max >= v.min, { error: "Cannot be less than min", path: ["max"] })
```
