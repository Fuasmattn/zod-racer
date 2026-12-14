---
id: t3-split-the-list
tier: 3
topic: transformation
title: A list smuggled in one string
targetType: type Answer = string[]
api:
  - z.string().transform
  - z.string().pipe
  - z.array
docs:
  - label: Pipes
    url: https://zod.dev/api#pipes
  - label: Arrays
    url: https://zod.dev/api#arrays
---

## Brief

Tags arrive as one comma-separated string. Hand back a proper array: split at
the commas, trim each entry, and refuse a list where any entry is empty.

## Accepts

- A comma-separated string of tags; the array of trimmed tags comes out.
- A single tag with no comma — an array of one.

## Rejects

- The empty string — splitting it leaves one empty entry.
- Two commas in a row, or an entry of only spaces.
- An actual array — the input is one string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'red, green, blue', expect: 'valid', output: ['red', 'green', 'blue'] },
  { input: 'solo', expect: 'valid', output: ['solo'], description: 'one entry, no comma' },
  { input: ' spaced ,out ', expect: 'valid', output: ['spaced', 'out'] },
  { input: '', expect: 'invalid', description: 'splitting leaves one empty entry' },
  { input: 'a,,b', expect: 'invalid', description: 'an empty entry hides between the commas' },
  { input: ['red', 'green'], expect: 'invalid', description: 'already an array — the input is one string' },
  { input: 7, expect: 'invalid' },
]
```

## Hints

1. First reshape the string into the thing you actually want, then hold that thing to list standards.
2. .transform splits and trims; .pipe hands the result to an array schema whose items must be non-empty.
3. z.string().transform((s) => s.split(",").map((t) => t.trim())).pipe(z.array(z.string().min(1)))

## Solution

```ts
import { z } from "zod"

export const schema = z
  .string()
  .transform((csv) => csv.split(",").map((entry) => entry.trim()))
  .pipe(z.array(z.string().min(1)))
```
