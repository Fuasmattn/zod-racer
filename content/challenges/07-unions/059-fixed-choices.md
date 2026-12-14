---
id: t2-fixed-choices
tier: 2
topic: unions
title: A delivery window
targetType: type Window = "morning" | "afternoon" | "evening"
api:
  - z.enum
docs:
  - label: Enums
    url: https://zod.dev/api#enums
---

## Brief

A courier offers exactly three delivery windows. The value is one string from
a fixed list — not a shape to describe, a list to recite. The starter knows
the trick but has lost a window.

## Accepts

- "morning", "afternoon" or "evening" — exactly as written.

## Rejects

- Different casing, such as "Morning".
- Any other string, including the empty one.
- A number. The list is not something you index into.

## Starter

```ts
import { z } from "zod"

// one of the three windows has gone missing
export const schema = z.enum(["morning", "afternoon"])
```

## Fixtures

```ts
const fixtures = [
  { input: 'morning', expect: 'valid' },
  { input: 'afternoon', expect: 'valid' },
  { input: 'evening', expect: 'valid' },
  { input: 'Morning', expect: 'invalid', description: 'the list is case-sensitive' },
  { input: 'night', expect: 'invalid' },
  { input: '', expect: 'invalid' },
  { input: 0, expect: 'invalid', description: 'not an index into the list' },
]
```

## Hints

1. The starter already works for two windows — compare its list against the spec.
2. z.enum takes the whole array of allowed strings; the result accepts those strings and nothing else.
3. z.enum(["morning", "afternoon", "evening"])

## Solution

```ts
import { z } from "zod"

export const schema = z.enum(["morning", "afternoon", "evening"])
```
