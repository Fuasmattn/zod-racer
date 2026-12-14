---
id: t2-sized-list
tier: 2
topic: collections
title: Between two and five
targetType: type Answer = string[]
note: A fixed count has its own word — .length(n) is min and max in one.
api:
  - z.array
  - z.array().min
  - z.array().max
  - z.array().length
docs:
  - label: Arrays
    url: https://zod.dev/api#arrays
---

## Brief

A poll ships with its options. One option is not a choice; six is a wall of
buttons. Two to five options, each with some text in it.

## Accepts

- An array of two to five options, both ends included.
- Options that are non-empty strings.

## Rejects

- Fewer than two options, including the empty array.
- More than five options.
- Any option that is empty or not a string.
- Anything that is not an array.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: ['yes', 'no'], expect: 'valid', description: 'two is the floor' },
  { input: ['a', 'b', 'c', 'd', 'e'], expect: 'valid', description: 'five is the ceiling' },
  { input: ['only one'], expect: 'invalid' },
  { input: ['a', 'b', 'c', 'd', 'e', 'f'], expect: 'invalid' },
  { input: [], expect: 'invalid' },
  { input: ['yes', ''], expect: 'invalid', description: 'every option needs text' },
  { input: 'yes, no', expect: 'invalid' },
]
```

## Hints

1. Yesterday's floor has a matching ceiling.
2. min and max chain on the array schema itself — they bound the count, not the elements.
3. z.array(z.string().min(1)).min(2).max(5)

## Solution

```ts
import { z } from "zod"

export const schema = z.array(z.string().min(1)).min(2).max(5)
```
