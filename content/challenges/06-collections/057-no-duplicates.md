---
id: t2-no-duplicates
tier: 2
topic: collections
title: Each name once
targetType: type Answer = Set<string>
note: An exact count has .size(n) — a floor and a ceiling in one call.
api:
  - z.set
  - z.set().min
  - z.set().size
  - z.string().min
docs:
  - label: Sets
    url: https://zod.dev/api#sets
---

## Brief

The entrants for a heat: each name can appear only once, so the data arrives
as a Set instance. And a race against nobody is no race — at least two names.

## Accepts

- A Set of two or more entrant names.
- Names that are non-empty strings.

## Rejects

- A Set with fewer than two names, including an empty one.
- An array, even without duplicates — it is not a Set.
- Any element that is empty or not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: new Set(['vance', 'varga']), expect: 'valid' },
  { input: new Set(['novak', 'nilsen', 'vance']), expect: 'valid' },
  { input: new Set(['vance']), expect: 'invalid', description: 'one entrant is not a race' },
  { input: new Set(), expect: 'invalid' },
  { input: ['vance', 'varga'], expect: 'invalid', description: 'an array is not a Set' },
  { input: new Set([1, 2]), expect: 'invalid' },
  { input: new Set(['vance', '']), expect: 'invalid' },
]
```

## Hints

1. The container itself guarantees no duplicates — your schema only names the container, the element rule, and a floor.
2. z.set wraps an element schema and accepts only Set instances; min bounds how many members, not how long they are.
3. z.set(z.string().min(1)).min(2)

## Solution

```ts
import { z } from "zod"

export const schema = z.set(z.string().min(1)).min(2)
```
