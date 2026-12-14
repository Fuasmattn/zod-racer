---
id: t1-tolerant-setting
tier: 1
topic: optionality
title: A page size that copes
targetType: type Answer = number
note: The stand-in answers before coercion ever runs — undefined never reaches Number().
api:
  - z.coerce.number
  - z.coerce.number().gt
  - z.coerce.number().lte
  - z.coerce.number().default
docs:
  - label: Coercion
    url: https://zod.dev/api#coercion
  - label: Defaults
    url: https://zod.dev/api#defaults
  - label: Numbers
    url: https://zod.dev/api#numbers
---

## Brief

The per-page item count comes from the URL's query string, so when it arrives
at all it arrives as text. The product rules: more than zero, at most 100, and
25 when nobody asks for anything. Whatever happens, the code downstream gets a
number.

## Accepts

- Numeric text or an actual number, above zero and at most 100 — the output is always a number.
- undefined, which comes out as 25.

## Rejects

- Zero or less, and anything above 100 — in text or in number form.
- Text that no reading turns into a number.
- null — coercion reads it as zero, and zero is out.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '42', expect: 'valid', output: 42, description: 'query strings speak only text' },
  { input: 100, expect: 'valid', output: 100, description: 'the ceiling itself is allowed' },
  { input: undefined, expect: 'valid', output: 25, description: 'nobody asked — house default' },
  { input: '0', expect: 'invalid', description: 'a page of zero items is no page' },
  { input: '101', expect: 'invalid' },
  { input: 'plenty', expect: 'invalid', description: 'no reading of it is a number' },
  { input: null, expect: 'invalid', description: 'Number(null) is 0, and 0 is out of range' },
]
```

## Hints

1. Three earlier days in one chain: the value arrives as text, lives in a range that is open at one end, and might not arrive at all.
2. Coerce first, then the strict floor and the inclusive ceiling, then the stand-in for undefined — all on one chain.
3. z.coerce.number().gt(0).lte(100).default(25)

## Solution

```ts
import { z } from "zod"

export const schema = z.coerce.number().gt(0).lte(100).default(25)
```
