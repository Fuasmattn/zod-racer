---
id: t1-number-from-text
tier: 1
topic: numbers
title: A number that arrives as text
targetType: type Answer = number
note: First schema whose output is not its input — what comes out is a number, whatever came in.
api:
  - z.coerce.number
docs:
  - label: Coercion
    url: https://zod.dev/api#coercion
---

## Brief

A quantity read from a form field. Form fields speak only string, but the
code downstream wants a number. For the first time, the schema does not just
check the value — it converts it on the way through.

## Accepts

- Numeric strings — they come out the other side as numbers.
- Actual numbers — they pass through unchanged.
- Even the empty string and booleans; conversion follows Number() and has opinions.

## Rejects

- Strings that do not convert to a number.
- undefined — there is nothing to convert.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '42', expect: 'valid', output: 42, description: 'text goes in, a number comes out' },
  { input: '3.14', expect: 'valid', output: 3.14 },
  { input: 7, expect: 'valid', output: 7, description: 'already a number — passes through' },
  { input: '', expect: 'valid', output: 0, description: 'Number of the empty string is 0 — coercion has opinions' },
  { input: true, expect: 'valid', output: 1, description: 'Number(true) is 1 — anything goes through Number()' },
  { input: 'abc', expect: 'invalid', description: 'Number cannot make sense of it' },
  { input: undefined, expect: 'invalid' },
]
```

## Hints

1. Every schema so far answered yes or no. This one must also change the value — the fixtures check what comes out, not just whether it gets in.
2. Zod has a converting twin for each primitive schema, grouped under one namespace; it runs Number() on the input before validating.
3. z.coerce.number()

## Solution

```ts
import { z } from "zod"

export const schema = z.coerce.number()
```
