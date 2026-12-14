---
id: t1-hello-boolean
tier: 1
topic: first-steps
title: True, false, and nothing in between
targetType: type Answer = boolean
note: No truthiness — the gate checks what a value is, not what an if-statement would make of it.
api:
  - z.boolean
docs:
  - label: Primitives
    url: https://zod.dev/api#primitives
---

## Brief

Accept exactly two values: true and false. The string "true" spells the word
but is still a string, and 1 is just a number that happens to feel affirmative.

## Accepts

- true.
- false.

## Rejects

- The strings "true" and "false" — text, not truth.
- 0 and 1, however truthy they act elsewhere.
- null and undefined.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: true, expect: 'valid' },
  { input: false, expect: 'valid', description: 'false is a boolean, not a failure' },
  { input: 'true', expect: 'invalid', description: 'spells the word, still a string' },
  { input: 'false', expect: 'invalid' },
  { input: 1, expect: 'invalid', description: 'truthy is not true' },
  { input: 0, expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Only two values in the whole language pass this gate, and neither is in quotes.
2. The primitive schemas convert nothing — the one for booleans rejects anything that is not already true or false.
3. z.boolean()

## Solution

```ts
import { z } from "zod"

export const schema = z.boolean()
```
