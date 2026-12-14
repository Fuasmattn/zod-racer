---
id: t3-tidy-input
tier: 3
topic: transformation
title: Tidy first, judge after
targetType: type Answer = string
note: The caller receives the tidied value, not the original — cleanup changes what comes out.
api:
  - z.string().trim
  - z.string().toLowerCase
  - z.string().min
docs:
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

Usernames arrive with stray spaces and random capitals. Clean the value up —
trimmed, lowercase — and only then require that something is left.

## Accepts

- Any string with at least one character after trimming; it comes out trimmed and lowercased.
- A string that is already tidy — it passes through unchanged.

## Rejects

- A string of only whitespace — after trimming, nothing is left.
- The empty string.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '  ZR-1  ', expect: 'valid', output: 'zr-1' },
  { input: 'pilot', expect: 'valid', output: 'pilot', description: 'already tidy — unchanged' },
  { input: 'MiXeD', expect: 'valid', output: 'mixed' },
  { input: '   ', expect: 'invalid', description: 'after trimming, nothing is left' },
  { input: '', expect: 'invalid' },
  { input: 7, expect: 'invalid' },
]
```

## Hints

1. Clean the value before you measure it — the order of operations is the whole puzzle.
2. Zod strings carry cleanup methods that rewrite the value; checks chained after them see the rewritten version.
3. z.string().trim().toLowerCase().min(1)

## Solution

```ts
import { z } from "zod"

export const schema = z.string().trim().toLowerCase().min(1)
```
