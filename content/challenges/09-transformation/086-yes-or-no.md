---
id: t3-yes-or-no
tier: 3
topic: transformation
title: The many spellings of true
targetType: type Answer = boolean
note: Coercing with Boolean() is JS truthiness — every non-empty string is true, including the string "false". That trap is why this schema exists.
api:
  - z.stringbool
docs:
  - label: Stringbool
    url: https://zod.dev/api#stringbool
  - label: Coercion
    url: https://zod.dev/api#coercion
---

## Brief

Environment variables can only say things in text: yes, no, 1, 0, true,
false. Read those words and produce a real boolean.

## Accepts

- The truthy spellings — true, 1, yes, on — producing true, in any casing.
- The falsy spellings — false, 0, no, off — producing false.

## Rejects

- Any string outside that vocabulary: maybe, 2, the empty string.
- An actual boolean or number — the input is text.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'yes', expect: 'valid', output: true },
  { input: '1', expect: 'valid', output: true },
  { input: 'TRUE', expect: 'valid', output: true, description: 'casing does not matter' },
  { input: 'no', expect: 'valid', output: false },
  { input: '0', expect: 'valid', output: false },
  { input: 'maybe', expect: 'invalid', description: 'not an answer' },
  { input: true, expect: 'invalid', description: 'already a boolean — this schema reads text' },
  { input: 1, expect: 'invalid' },
]
```

## Hints

1. This is not truthiness — truthiness would call the word false true. The schema knows a fixed vocabulary.
2. Zod has a dedicated schema for boolean-words-in-strings, with a sensible default vocabulary.
3. z.stringbool()

## Solution

```ts
import { z } from "zod"

export const schema = z.stringbool()
```
