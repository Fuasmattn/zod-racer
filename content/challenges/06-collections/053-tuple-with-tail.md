---
id: t2-tuple-with-tail
tier: 2
topic: collections
title: A name, then lap times
targetType: type Answer = [string, ...number[]]
api:
  - z.tuple
  - z.string().min
  - z.number().positive
docs:
  - label: Tuples
    url: https://zod.dev/api#tuples
---

## Brief

A result line starts with the pilot's name, then every lap time they posted —
none yet is fine, twenty is fine. The head is fixed; the tail grows.

## Accepts

- A non-empty string in the first position, always.
- Any number of lap times after it, including none.
- Lap times that are positive numbers.

## Rejects

- The empty array — the name is not optional.
- A first element that is not a string.
- Any tail element that is not a positive number.
- A bare name outside an array.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: ['vance', 102.4, 98.7], expect: 'valid' },
  { input: ['rookie'], expect: 'valid', description: 'no laps yet — the tail may be empty' },
  { input: ['reyes', 99.1], expect: 'valid' },
  { input: [], expect: 'invalid', description: 'the head is required' },
  { input: [88.1, 92.3], expect: 'invalid', description: 'the first position is the name' },
  { input: ['reyes', 'fast'], expect: 'invalid', description: 'the tail is numbers only' },
  { input: ['reyes', -3], expect: 'invalid' },
  { input: 'reyes', expect: 'invalid' },
]
```

## Hints

1. The first position is fixed; everything after it follows one repeating rule.
2. z.tuple takes a second argument after the fixed positions: a schema for the rest.
3. z.tuple([z.string().min(1)], z.number().positive())

## Solution

```ts
import { z } from "zod"

export const schema = z.tuple([z.string().min(1)], z.number().positive())
```
