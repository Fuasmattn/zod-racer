---
id: t1-non-empty-string
tier: 1
topic: first-steps
title: A string with something in it
targetType: type Answer = string
api:
  - z.string
  - z.string().min
docs:
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

Accept any string with at least one character.

## Accepts

- A string of one character or more.
- A single space — that is a character.

## Rejects

- The empty string.
- Anything that is not a string, including null and undefined.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'hi', expect: 'valid' },
  { input: 'a', expect: 'valid' },
  { input: ' ', expect: 'valid', description: 'a space is a character' },
  { input: '', expect: 'invalid' },
  { input: 123, expect: 'invalid' },
  { input: null, expect: 'invalid' },
  { input: undefined, expect: 'invalid' },
]
```

## Hints

1. Start from the type of the thing itself, then constrain it.
2. A string has a length, and Zod can set a floor under it.
3. z.string().min(1)

## Solution

```ts
import { z } from "zod"

export const schema = z.string().min(1)
```
