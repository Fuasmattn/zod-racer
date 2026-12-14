---
id: t2-list-of
tier: 2
topic: collections
title: A list of tags
targetType: type Answer = string[]
api:
  - z.array
  - z.string().min
docs:
  - label: Arrays
    url: https://zod.dev/api#arrays
---

## Brief

Until now every schema guarded a single value. This payload is tags — zero or
more of them, each a non-empty string. The starter already validates one tag;
make it validate the whole list.

## Accepts

- An array of non-empty strings, in any number.
- The empty array — no tags is a legitimate state.

## Rejects

- A lone tag that is not wrapped in an array.
- Any element that is empty or not a string — every element is checked.
- Anything that is not an array at all.

## Starter

```ts
import { z } from "zod"

// This passes one tag. The payload is a whole list of them.
export const schema = z.string().min(1)
```

## Fixtures

```ts
const fixtures = [
  { input: ['zodracer', 'rebuilt'], expect: 'valid' },
  { input: ['solo'], expect: 'valid' },
  { input: [], expect: 'valid', description: 'an empty list is still a list' },
  { input: 'solo', expect: 'invalid', description: 'one tag is not a list of tags' },
  { input: ['ok', ''], expect: 'invalid', description: 'every element is checked' },
  { input: [7], expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. The rule for one tag is already written; the new question is how to say "many of these".
2. Zod wraps an element schema in an array schema — the element goes inside as an argument.
3. z.array(z.string().min(1))

## Solution

```ts
import { z } from "zod"

export const schema = z.array(z.string().min(1))
```
