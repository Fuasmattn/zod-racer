---
id: t3-any-json
tier: 3
topic: advanced
title: Everything JSON can say, nothing it cannot
targetType: type Answer = string | number | boolean | null | Answer[] | { [key: string]: Answer }
api:
  - z.json
docs:
  - label: JSON
    url: https://zod.dev/api#json
---

## Brief

Accept any value that would survive a round trip through JSON — strings,
numbers, booleans, null, and arrays and plain objects of the same, nested
however deep. Nothing JSON cannot write down.

## Accepts

- Strings, numbers, booleans, and null.
- Arrays and plain objects of JSON values, nested arbitrarily.

## Rejects

- undefined — JSON has no word for it.
- Class instances like Date or Map, at any depth, even though they hold data.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  {
    input: { pilots: [{ name: 'ada', active: true, score: 9.5, notes: null }] },
    expect: 'valid',
    description: 'nesting is fine as long as every leaf is JSON',
  },
  { input: 'plain text', expect: 'valid' },
  { input: null, expect: 'valid', description: 'null is a JSON value in its own right' },
  { input: [1, 'two', false, null], expect: 'valid' },
  { input: undefined, expect: 'invalid', description: 'JSON has no undefined' },
  { input: new Date(), expect: 'invalid', description: 'a Date holds data, but it is not JSON' },
  {
    input: { when: new Date() },
    expect: 'invalid',
    description: 'one non-JSON leaf poisons the whole value',
  },
  { input: new Map([['a', 1]]), expect: 'invalid' },
]
```

## Hints

1. The set you are describing is exactly what JSON.stringify can faithfully record — and Zod knows that set as one ready-made schema.
2. Do not build the recursive union yourself — there is a top-level schema meaning precisely "a JSON value".
3. z.json()

## Solution

```ts
import { z } from "zod"

export const schema = z.json()
```
