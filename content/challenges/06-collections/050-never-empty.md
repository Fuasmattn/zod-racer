---
id: t2-never-empty
tier: 2
topic: collections
title: A list with something in it
targetType: type Answer = string[]
note: z.array(x).nonempty() is the same gate with a sharper inferred type, [string, ...string[]].
api:
  - z.array
  - z.array().min
  - z.array().nonempty
docs:
  - label: Arrays
    url: https://zod.dev/api#arrays
---

## Brief

A launch checklist arrives as a list of steps. A list, yes — but an empty
checklist checks nothing. At least one step, or it does not count.

## Accepts

- An array of one or more strings.
- What each step says is not this challenge's business — any string will do.

## Rejects

- The empty array.
- A single step not wrapped in an array.
- Any element that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: ['ignite engines'], expect: 'valid' },
  { input: ['straps', 'canopy', 'ignition'], expect: 'valid' },
  { input: [], expect: 'invalid', description: 'an empty checklist checks nothing' },
  { input: 'ignite engines', expect: 'invalid', description: 'one step is not a list' },
  { input: [42], expect: 'invalid' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. On day five you put a floor under a string's length. A list has a length too.
2. Array constraints chain after the array schema, just like string ones — min sets the floor, and nonempty is the named shorthand for a floor of one.
3. z.array(z.string()).min(1)

## Solution

```ts
import { z } from "zod"

export const schema = z.array(z.string()).min(1)
```
